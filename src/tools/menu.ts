import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SOLD, olapSum, period, num } from '../iiko/olap.js';
import { money, pct, qty, ratio, table, text } from '../format.js';
import { dateFromArg, dateToArg, departmentsArg, READ_ONLY, resolveDepartments, safe, periodLabel, type GetClient } from './common.js';

export type MenuClass = 'star' | 'plowhorse' | 'puzzle' | 'dog';

export interface MenuItem { dish: string; group: string; qty: number; revenue: number; cost: number }

const ADVICE: Record<MenuClass, string> = {
  star: 'Stars — popular and profitable: keep quality and the place on the menu, do not discount.',
  plowhorse: 'Plowhorses — popular, low margin: raise the price a little, cut portion or recipe cost, pair with profitable sides.',
  puzzle: 'Puzzles — profitable but rarely ordered: move to a better spot on the menu, rename, let waiters recommend.',
  dog: 'Dogs — rarely ordered and low margin: candidates to remove or rework.',
};

/**
 * Menu engineering (Kasavana–Smith): popularity = share of portions vs 70% of an equal share;
 * margin = profit per portion vs the menu's average profit per portion.
 */
export function classify(items: MenuItem[]): Array<MenuItem & { cls: MenuClass; margin: number; mix: number }> {
  const totalQty = items.reduce((s, i) => s + i.qty, 0);
  const avgMargin = ratio(items.reduce((s, i) => s + i.revenue - i.cost, 0), totalQty);
  const popular = items.length ? (1 / items.length) * 0.7 : 0;
  return items.map((i) => {
    const margin = ratio(i.revenue - i.cost, i.qty);
    const mix = ratio(i.qty, totalQty);
    const hiPop = mix >= popular;
    const hiMargin = margin >= avgMargin;
    return { ...i, margin, mix, cls: hiPop ? (hiMargin ? 'star' : 'plowhorse') : hiMargin ? 'puzzle' : 'dog' };
  });
}

export function registerMenuTools(server: McpServer, getClient: GetClient) {
  server.registerTool(
    'menu_engineering',
    {
      title: 'Menu engineering',
      description:
        'Menu engineering matrix (Kasavana–Smith): every dish is a Star (popular, high margin), Plowhorse (popular, low margin), ' +
        'Puzzle (high margin, rarely ordered) or Dog (neither), with what to do about each. Margin = revenue minus cost per portion from iiko. ' +
        'Works best inside one category — pass dish_group (e.g. "Горячее", "Pizza"), since drinks and mains are not comparable.',
      inputSchema: {
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        dish_group: z.string().optional().describe('Only dishes whose group name contains this text. Strongly recommended.'),
        min_qty: z.number().int().min(0).default(3).describe('Ignore dishes sold fewer times (test items, one-offs).'),
        limit: z.number().int().min(1).max(100).default(15).describe('Dishes shown per class.'),
      },
      annotations: { title: 'Menu engineering', ...READ_ONLY },
    },
    safe(async ({ date_from, date_to, points, dish_group, min_qty, limit }) => {
      const client = getClient();
      const departments = await resolveDepartments(client, points);
      let rows = await olapSum(client, {
        reportType: 'SALES', groupBy: ['DishName', 'DishGroup'], sum: ['DishAmountInt', 'DishDiscountSumInt', 'ProductCostBase.ProductCost'],
        filters: SOLD, period: period(date_from, date_to), departments,
      });
      if (dish_group) rows = rows.filter((r) => String(r.DishGroup ?? '').toLowerCase().includes(dish_group.toLowerCase()));
      const all: MenuItem[] = rows
        .map((r) => ({ dish: String(r.DishName ?? '—'), group: String(r.DishGroup ?? '—'), qty: num(r.DishAmountInt), revenue: num(r.DishDiscountSumInt), cost: num(r['ProductCostBase.ProductCost']) }))
        .filter((i) => i.qty >= Math.max(min_qty, 0.0001));
      const noCost = all.filter((i) => i.cost <= 0);
      const items = all.filter((i) => i.cost > 0);
      if (items.length < 4) return text(`_Too few dishes with sales and cost to build a matrix (${items.length}). Widen the period or the dish group._`);
      const res = classify(items);
      const totalQty = items.reduce((s, i) => s + i.qty, 0);
      const avgMargin = ratio(items.reduce((s, i) => s + i.revenue - i.cost, 0), totalQty);
      const order: MenuClass[] = ['star', 'plowhorse', 'puzzle', 'dog'];
      const summary = table(
        ['class', 'dishes', 'portions', 'revenue', 'profit'],
        order.map((c) => {
          const g = res.filter((i) => i.cls === c);
          return [c, String(g.length), pct(g.reduce((s, i) => s + i.qty, 0), totalQty), money(g.reduce((s, i) => s + i.revenue, 0)), money(g.reduce((s, i) => s + i.revenue - i.cost, 0))];
        }),
      );
      const sections = order.map((c) => {
        const g = res.filter((i) => i.cls === c).sort((a, b) => b.revenue - a.revenue);
        if (!g.length) return '';
        return `**${ADVICE[c]}**\n` + table(
          ['dish', 'group', 'portions', 'menu mix', 'avg price', 'profit / portion', 'food cost', 'revenue'],
          g.map((i) => [i.dish, i.group, qty(i.qty), pct(i.qty, totalQty), money(ratio(i.revenue, i.qty)), money(i.margin), pct(i.cost, i.revenue), money(i.revenue)]),
          limit,
        );
      });
      return text(
        `**Menu engineering, ${periodLabel(date_from, date_to)}${dish_group ? ` · group "${dish_group}"` : ' · all dishes'}${departments ? ' · ' + departments.join(', ') : ''}** — ${items.length} dishes, ` +
          `average profit per portion ${money(avgMargin)}, popular = at least ${pct(0.7, items.length, 2)} of portions`,
        summary,
        ...sections,
        noCost.length ? `_${noCost.length} dishes have no cost in iiko (no recipe card) and are left out: ${noCost.slice(0, 10).map((i) => i.dish).join(', ')}${noCost.length > 10 ? '…' : ''}._` : undefined,
        dish_group ? undefined : '_Tip: run it per dish group — mixing drinks, mains and desserts skews the averages._',
      );
    }),
  );
}
