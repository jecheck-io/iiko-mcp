import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { registerSalesTools } from './tools/sales.js';
import { registerControlTools } from './tools/control.js';
import { registerStockTools } from './tools/stock.js';
import { registerReportTools } from './tools/reports.js';
import { registerTeamTools } from './tools/team.js';
import { registerServiceTools } from './tools/service.js';
import { registerMenuTools } from './tools/menu.js';
import type { GetClient } from './tools/common.js';

export const NAME = 'iiko-mcp';
export const VERSION = '0.2.0';

const INSTRUCTIONS = `Read-only access to a restaurant's iikoServer (iiko back office; outside the CIS the same system is sold as Syrve — Syrve Server / Syrve Office, same API): sales, food cost, menu engineering, sales by employee and channel, busy hours, kitchen speed, deliveries, hours and labour cost, voids and discounts, cash shifts, purchases, stock and saved iikoOffice / Syrve Office reports.
Call the system by the name the user uses (iiko or Syrve).
Start with restaurant_info to learn today's date, points and stores. Dates are YYYY-MM-DD, inclusive.
Prefer the ready-made tools; use saved_reports / run_saved_report for the restaurant's own reports and olap_fields + olap_report for anything else.
iiko asks to keep periods short (a day, a week, at most a month for custom reports) and to run one request at a time; the tools already respect that.
Answer in the user's language, lead with the conclusion, then the numbers.
This is an unofficial open-source project by jeCheck (jecheck.io); it is not affiliated with iiko or Syrve.`;

export function createServer(getClient: GetClient): McpServer {
  const server = new McpServer({ name: NAME, version: VERSION, title: 'iiko MCP by jeCheck', websiteUrl: 'https://jecheck.io' }, { instructions: INSTRUCTIONS });
  registerReportTools(server, getClient);
  registerSalesTools(server, getClient);
  registerControlTools(server, getClient);
  registerStockTools(server, getClient);
  registerTeamTools(server, getClient);
  registerServiceTools(server, getClient);
  registerMenuTools(server, getClient);
  registerPrompts(server);
  return server;
}

function registerPrompts(server: McpServer) {
  const prompt = (name: string, title: string, description: string, args: Record<string, z.ZodType<string | undefined>>, build: (a: Record<string, string | undefined>) => string) =>
    server.registerPrompt(name, { title, description, argsSchema: args as any }, (a: any) => ({
      messages: [{ role: 'user' as const, content: { type: 'text' as const, text: build(a) } }],
    }));

  const pointArg = z.string().optional().describe('Точка (необязательно)');

  prompt(
    'morning_report',
    'Утренний отчёт управляющего',
    'Yesterday at a glance: revenue vs last week, checks, food cost, voids, cash shifts.',
    { point: pointArg },
    ({ point }) =>
      `Сделай утренний отчёт по ресторану${point ? ` (точка: ${point})` : ''} за вчера. ` +
      'Сначала узнай сегодняшнюю дату через restaurant_info. Затем: выручка, чеки и средний чек за вчера в сравнении с тем же днём неделю назад (sales_compare с custom-периодом); ' +
      'выручка по точкам; фудкост; удаления блюд (voids_and_discounts kind=voids); кассовые смены с расхождениями (cash_shifts only_with_difference=true). ' +
      'Начни с трёх главных выводов и того, на что обратить внимание сегодня. Коротко, без воды.',
  );

  prompt(
    'weekly_review',
    'Итоги недели по точкам',
    'Last full week by point vs the week before, top movers, best and worst dishes.',
    { point: pointArg },
    ({ point }) =>
      `Подведи итоги прошлой полной недели (пн–вс)${point ? ` по точке ${point}` : ' по всем точкам'}. ` +
      'Сравни с предыдущей неделей по точкам (sales_compare group_by=point), покажи, где выручка и средний чек выросли и упали сильнее всего, ' +
      'топ-10 и антитоп-10 блюд по прибыли, фудкост по группам блюд. Закончи списком из 3–5 действий на следующую неделю.',
  );

  prompt(
    'food_cost_review',
    'Разбор фудкоста за месяц',
    'Food cost by group and dish for last month, price increases from suppliers.',
    { point: pointArg },
    ({ point }) =>
      `Разбери фудкост за прошлый календарный месяц${point ? ` по точке ${point}` : ''}. ` +
      'Фудкост общий и по группам блюд (food_cost), блюда с самым высоким фудкостом при заметной выручке (top_dishes sort_by=food_cost), ' +
      'рост закупочных цен против предыдущего месяца (purchases kind=price_changes). Объясни, что сильнее всего тянет фудкост вверх и что можно сделать.',
  );

  prompt(
    'loss_check',
    'Проверка на потери и злоупотребления',
    'Voids, discounts, returns and cash differences: unusual employees, points and hours.',
    { point: pointArg, days: z.string().optional().describe('За сколько дней, по умолчанию 14') },
    ({ point, days }) =>
      `Проверь последние ${days || '14'} дней${point ? ` по точке ${point}` : ''} на признаки потерь и злоупотреблений: ` +
      'удаления блюд без списания и кто их авторизовал, скидки по кассирам и типам, возвраты чеков, кассовые смены с расхождениями и подозрительные смены. ' +
      'Сравни сотрудников и точки между собой, найди выбросы. Не обвиняй людей — сформулируй, что проверить и у кого уточнить.',
  );

  prompt(
    'compare_points',
    'Сравнение точек',
    'Ranks points by revenue, average check, food cost and voids for a period.',
    { period: z.string().optional().describe('Период словами, например «прошлый месяц»') },
    ({ period }) =>
      `Сравни все точки за ${period || 'прошлый месяц'}: выручка, чеки, средний чек, выручка на гостя, фудкост, доля скидок и удалений. ` +
      'Сделай рейтинг, найди лучшие и отстающие точки и объясни, чем они отличаются.',
  );
}
