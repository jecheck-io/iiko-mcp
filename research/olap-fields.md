# Поля OLAP iikoServer 9.5 (снято с живого сервера 2026-12-13)

Метаданные полей, без данных ресторана. G — группировка, A — агрегат, F — фильтр.

## SALES (285)

| Поле | Название | Тип | G/A/F | Теги |
|---|---|---|---|---|
| `CookingPlaceType` | Тип места приготовления | STRING | G-F | Блюда |
| `DeletedWithWriteoff` | Блюдо удалено | ENUM | G-F | Блюда |
| `DishCategory` | Категория блюда | STRING | G-F | Блюда |
| `DishCategory.Accounting` | Бухгалтерская категория блюда | STRING | G-F | Блюда |
| `DishCategory.Accounting.Id` | ID бухгалтерской категории блюда | ID | G-F | Блюда |
| `DishCategory.Id` | ID категории блюда | ID_STRING | G-F | Блюда |
| `DishCode` | Код блюда | STRING | G-F | Блюда |
| `DishCode.Quick` | Код быстрого набора блюда | STRING | G-F | Блюда |
| `DishForeignName` | Наименование блюда на иностранном языке | STRING | G-F | Блюда |
| `DishFullName` | Полное наименование блюда | STRING | G-F | Блюда |
| `DishGroup` | Группа блюда | STRING | G-F | Блюда |
| `DishGroup.Hierarchy` | Иерархия блюда | STRING | G-F | Блюда |
| `DishGroup.Id` | ID группы блюда | ID | G-F | Блюда |
| `DishGroup.Num` | Код группы блюда | STRING | G-F | Блюда |
| `DishGroup.SecondParent` | Группа блюда 2-го уровня | STRING | G-F | Блюда |
| `DishGroup.ThirdParent` | Группа блюда 3-го уровня | STRING | G-F | Блюда |
| `DishGroup.TopParent` | Группа блюда 1-го уровня | STRING | G-F | Блюда |
| `DishId` | ID блюда | ID_STRING | G-F | Блюда |
| `DishMeasureUnit` | Единица измерения | STRING | G-F | Блюда |
| `DishName` | Блюдо | STRING | G-F | Блюда |
| `DishSize.Id` | ID размера блюда | ID_STRING | G-F | Блюда |
| `DishSize.Name` | Размер блюда | STRING | G-F | Блюда |
| `DishSize.Priority` | Порядковый номер размера блюда | INTEGER | G-F | Блюда |
| `DishSize.Scale.Id` | ID шкалы размеров блюда | ID | G-F | Блюда |
| `DishSize.Scale.Name` | Шкала размеров блюда | STRING | G-F | Блюда |
| `DishSize.ShortName` | Код размера блюда | STRING | G-F | Блюда |
| `DishTag.Id` | ID пользовательского свойства | ID | G-F | Блюда |
| `DishTag.Name` | Пользовательское свойство | STRING | G-F | Блюда |
| `DishTags.IdsCombo` | ID пользовательских свойств (комб.) | STRING | G-F | Блюда |
| `DishTags.NamesCombo` | Пользовательские свойства (комб.) | STRING | G-F | Блюда |
| `DishTaxCategory.Id` | ID налоговой категории | ID | G-F | Блюда |
| `DishTaxCategory.Name` | Налоговая категория | STRING | G-F | Блюда |
| `DishType` | Тип товара | ENUM | G-F | Блюда |
| `ItemSaleEventDiscountType` | Наименование скидки, надбавки | STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboAmount` | Количество Комбо | INTEGER | -A- | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboGroupId` | ID Шага Комбо | ID_STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboGroupName` | Шаг Комбо | STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboId` | ID Комбо | ID_STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboName` | Название Комбо | STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboSizeId` | ID размера Комбо | ID_STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboSizeName` | Размер Комбо | STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.DiscountAmount` | Колич. блюд со скидкой | AMOUNT | -A- | Блюда, Скидки/надбавки |
| `SoldWithDish` | Продано с блюдом | STRING | G-F | Блюда |
| `SoldWithDish.Id` | ID основного блюда | ID_STRING | G-F | Блюда |
| `Bonus.CardNumber` | Номер бонусной карты | STRING | G-F | Бонусы |
| `Bonus.Sum` | Сумма бонуса | MONEY | -A- | Бонусы |
| `Bonus.Type` | Тип бонуса | STRING | G-F | Бонусы |
| `IncentiveSumBase.Sum` | Мотивационный бонус | MONEY | -A- | Бонусы |
| `Cooking.Cooking1Duration.Avg` | Продолжительность приготовления 1 (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.Cooking2Duration.Avg` | Продолжительность приготовления 2 (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.Cooking3Duration.Avg` | Продолжительность приготовления 3 (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.Cooking4Duration.Avg` | Продолжительность приготовления 4 (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.CookingDuration.Avg` | Продолжительность приготовления (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.CookingLateTime.Avg` | Опоздание приготовления (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.FeedLateTime.Avg` | Опоздание подачи (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.GuestWaitTime.Avg` | Продолжительность ожидания гостя (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.KitchenTime.Avg` | Продолжительность работы кухни (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.ServeTime.Avg` | Продолжительность подачи гостю (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.StartDelayTime.Avg` | Задержка начала приготовления (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Delivery.DelayAvg` | Ср.опоздание доставки(мин) | AMOUNT | -A- | Временные интервалы, Доставка |
| `Delivery.WayDurationAvg` | Ср.время в пути(мин) | AMOUNT | -A- | Временные интервалы, Доставка |
| `Delivery.WayDurationSum` | Сумм.время в пути(мин) | INTEGER | -A- | Временные интервалы, Доставка |
| `CloseTime` | Время закрытия | DATETIME | G-F | Время, Заказ |
| `CloseTime.Minutes15` | 15-минутный интервал закрытия | STRING | G-F | Время |
| `DayOfWeekOpen` | День недели | STRING | G-F | Время |
| `Delivery.ActualTime` | Фактическое время доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.BillTime` | Время печати накладной | DATETIME | G-F | Время, Доставка |
| `Delivery.CloseTime` | Время закрытия доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.ConfirmTime` | Время подтверждения доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.CookingFinishTime` | Время окончания приготовления | DATETIME | G-F | Время, Доставка, Приготовление |
| `Delivery.CookingToSendDuration` | Длит: посл.серв.печать-отправка | INTEGER | -A- | Время, Доставка |
| `Delivery.Delay` | Опоздание доставки(мин) | INTEGER | G-F | Время, Доставка |
| `Delivery.DiffBetweenActualDeliveryTimeAndPredictedDeliveryTime` | Отклонение от сроков доставки, фактическое от прогнозируемого (мин) | INTEGER | G-F | Время, Доставка |
| `Delivery.ExpectedTime` | Планируемое время доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.PackedTime` | Время окончания сборки доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.PredictedCookingCompleteTime` | Прогнозируемое время окончания готовки заказа | DATETIME | G-F | Время, Доставка |
| `Delivery.PredictedDeliveryTime` | Прогнозируемое время доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.PrintTime` | Время печати доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.SendTime` | Время отправки доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.WayDuration` | Время в пути(мин) | INTEGER | G-F | Время, Доставка |
| `DishServicePrintTime` | Сервисная печать блюда | DATETIME | G-F | Время |
| `DishServicePrintTime.Max` | Сервисная печать последнего блюда | DATETIME | -A- | Время |
| `DishServicePrintTime.OpenToLastPrintDuration` | Длит: откр.-посл.серв.печать | INTEGER | -A- | Время |
| `HourClose` | Час закрытия | STRING | G-F | Время |
| `HourOpen` | Час открытия | STRING | G-F | Время |
| `Mounth` | Месяц | STRING | G-F | Время |
| `OpenDate.Typed` | Учетный день | DATE | G-F | Время |
| `OpenTime` | Время открытия | DATETIME | G-F | Время, Заказ |
| `OpenTime.Minutes15` | 15-минутный интервал открытия | STRING | G-F | Время |
| `OrderTime.AverageOrderTime` | Ср.время обсл.(мин) | AMOUNT | -A- | Время, Заказ |
| `OrderTime.AveragePrechequeTime` | Ср.время в пречеке (мин) | AMOUNT | -A- | Время, Заказ |
| `OrderTime.OrderLength` | Время обслуживания (мин) | INTEGER | G-F | Время, Заказ |
| `OrderTime.OrderLengthSum` | Время обсл.сумм.(мин) | INTEGER | -A- | Время, Заказ |
| `OrderTime.PrechequeLength` | Время в пречеке (мин) | INTEGER | G-F | Время, Заказ |
| `PrechequeTime` | Время пречека | DATETIME | G-F | Время, Заказ |
| `QuarterOpen` | Квартал | STRING | G-F | Время |
| `WeekInMonthOpen` | Неделя месяца | STRING | G-F | Время |
| `WeekInYearOpen` | Неделя года | STRING | G-F | Время |
| `YearOpen` | Год | STRING | G-F | Время |
| `CardOwner` | Владелец карты гостя | STRING | G-F | Гости |
| `Delivery.CustomerCardNumber` | Номер карты клиента | STRING | G-F | Гости, Доставка, Клиент доставки |
| `Delivery.CustomerCardType` | Тип карты клиента | STRING | G-F | Гости, Доставка, Клиент доставки |
| `Delivery.CustomerComment` | Комментарий к клиенту | STRING | G-F | Гости, Доставка |
| `Delivery.CustomerCreatedDateTyped` | Дата создания клиента | DATE | G-F | Гости, Доставка, Клиент доставки |
| `Delivery.CustomerMarketingSource` | Реклама клиента | STRING | G-F | Гости, Доставка, Клиент доставки |
| `Delivery.CustomerPhone` | Телефон клиента | STRING | G-F | Гости, Доставка, Клиент доставки |
| `GuestNum` | Количество гостей | AMOUNT | GAF | Гости |
| `GuestNum.Avg` | Ср.кол-во гостей на чек | AMOUNT | -A- | Гости |
| `OrderDiscount.GuestCard` | Гостевая карта | STRING | G-F | Гости, Скидки/надбавки |
| `OrderDiscount.Type` | Тип скидки | STRING | G-F | Гости, Скидки/надбавки |
| `OrderDiscount.Type.IDs` | ID типов скидок | STRING | G-F | Гости, Скидки/надбавки |
| `OrderIncrease.Type` | Тип надбавки | STRING | G-F | Гости, Скидки/надбавки |
| `OrderIncrease.Type.IDs` | ID типов надбавок | STRING | G-F | Гости, Скидки/надбавки |
| `PriceCategory` | Ценовая категория клиента | STRING | G-F | Гости, Скидки/надбавки |
| `PriceCategoryCard` | ЦК номер карты | STRING | G-F | Гости, Скидки/надбавки |
| `PriceCategoryDiscountCardOwner` | ЦК владелец карты | STRING | G-F | Гости, Скидки/надбавки |
| `PriceCategoryUserCardOwner` | ЦК контрагент | STRING | G-F | Гости, Скидки/надбавки |
| `Delivery.Address` | Адрес | STRING | G-F | Доставка |
| `Delivery.AggregatedAvgCourierMark` | Средняя оценка курьера, % | AMOUNT | -A- | Доставка, Отзывы клиентов |
| `Delivery.AggregatedAvgFoodMark` | Средняя оценка кухни, % | AMOUNT | -A- | Доставка, Отзывы клиентов |
| `Delivery.AggregatedAvgMark` | Средняя оценка доставки, % | AMOUNT | -A- | Доставка, Отзывы клиентов |
| `Delivery.AggregatedAvgOperatorMark` | Средняя оценка оператора, % | AMOUNT | -A- | Доставка, Отзывы клиентов |
| `Delivery.AvgCourierMark` | Оценка курьера, % | AMOUNT | G-F | Доставка, Отзывы клиентов |
| `Delivery.AvgFoodMark` | Оценка кухни, % | AMOUNT | G-F | Доставка, Отзывы клиентов |
| `Delivery.AvgMark` | Оценка доставки, % | AMOUNT | G-F | Доставка, Отзывы клиентов |
| `Delivery.AvgOperatorMark` | Оценка оператора, % | AMOUNT | G-F | Доставка, Отзывы клиентов |
| `Delivery.CancelCause` | Причина отмены доставки | STRING | G-F | Доставка |
| `Delivery.CancelComment` | Комментарий к отмене доставки | STRING | G-F | Доставка |
| `Delivery.City` | Город | STRING | G-F | Доставка |
| `Delivery.Courier` | Курьер | STRING | G-F | Доставка |
| `Delivery.Courier.Id` | ID курьера | STRING | G-F | Доставка |
| `Delivery.CustomerName` | ФИО клиента | STRING | G-F | Доставка |
| `Delivery.CustomerOpinionComment` | Отзыв клиента | STRING | G-F | Доставка, Отзывы клиентов |
| `Delivery.DeliveryComment` | Комментарий к доставке | STRING | G-F | Доставка |
| `Delivery.DeliveryOperator` | Оператор доставки | STRING | G-F | Доставка |
| `Delivery.DeliveryOperator.Id` | ID оператора доставки | STRING | G-F | Доставка |
| `Delivery.EcsService` | Курьерская служба | STRING | G-F | Доставка |
| `Delivery.Email` | e-mail доставки | STRING | G-F | Доставка, Клиент доставки |
| `Delivery.ExternalCartographyId` | Идентификатор адреса | STRING | G-F | Доставка |
| `Delivery.Id` | ID доставки | ID | G-F | Доставка |
| `Delivery.Index` | Индекс адреса | STRING | G-F | Доставка |
| `Delivery.IsAsap` | Как можно скорее | ENUM | G-F | Доставка |
| `Delivery.IsDelivery` | Доставка | ENUM | G-F | Доставка |
| `Delivery.Line1` | Куда везти | STRING | G-F | Доставка |
| `Delivery.Line2` | Детали адреса | STRING | G-F | Доставка |
| `Delivery.MarketingSource` | Реклама | STRING | G-F | Доставка |
| `Delivery.Number` | Номер доставки | INTEGER | G-F | Доставка |
| `Delivery.Phone` | Телефон доставки | STRING | G-F | Доставка, Клиент доставки |
| `Delivery.Region` | Район | STRING | G-F | Доставка |
| `Delivery.ServiceType` | Тип доставки | ENUM | G-F | Доставка |
| `Delivery.SourceKey` | Источник доставки | STRING | G-F | Доставка |
| `Delivery.Street` | Улица | STRING | G-F | Доставка |
| `Delivery.Zone` | Зона доставки | STRING | G-F | Доставка |
| `Banquet` | Банкет | ENUM | G-F | Заказ |
| `Comment` | Комментарий к блюду | STRING | G-F | Заказ |
| `DeletionComment` | Комментарий к удалению блюда | STRING | G-F | Заказ |
| `DishAmountInt` | Количество блюд | AMOUNT | GAF | Заказ |
| `DishAmountInt.PerOrder` | Ср. количество блюд на чек | AMOUNT | -A- | Заказ |
| `DishReturnSum` | Сумма возврата | MONEY | GAF | Заказ |
| `DishReturnSum.withoutVAT` | Сумма возврата без НДС | MONEY | -A- | Заказ |
| `ExternalNumber` | Внешний номер заказа | STRING | G-F | Заказ |
| `FiscalChequeNumber` | Номера фиск. чеков | STRING | G-F | Заказ |
| `GroupOrderId` | ID группового заказа | ID | G-F | Заказ |
| `GroupOrderNum` | Номер группового чека | INTEGER | G-F | Заказ |
| `ItemSaleEvent.Id` | ID позиции заказа | ID | G-F | Заказ |
| `NonCashPaymentType` | Безналичный тип оплаты | STRING | G-F | Заказ |
| `NonCashPaymentType.DocumentType` | Тип документа списания | ENUM | G-F | Заказ |
| `OrderComment` | Комментарий заказа | STRING | G-F | Заказ |
| `OrderDeleted` | Заказ удален | ENUM | G-F | Заказ |
| `OrderItems` | Позиций чека | INTEGER | -A- | Заказ |
| `OrderNum` | Номер чека | INTEGER | GAF | Заказ |
| `OrderServiceType` | Режим обслуживания | ENUM | G-F | Заказ |
| `OrderType` | Тип заказа | STRING | G-F | Заказ |
| `OrderType.Id` | ID типа заказа | ID_STRING | G-F | Заказ |
| `OrderWaiter.Id` | ID официанта заказа | ID_STRING | G-F | Заказ, Сотрудники |
| `OrderWaiter.Name` | Официант заказа | STRING | G-F | Заказ, Сотрудники |
| `OriginName` | Источник заказа | STRING | G-F | Заказ |
| `PayableAmountInt` | Количество платных блюд | AMOUNT | GAF | Заказ |
| `PublicExternalData` | Публичные данные плагинов | STRING | G-F | Заказ |
| `PublicExternalData.Xml` | Публичные данные плагинов (XML) | STRING | G-F | Заказ |
| `RemovalType` | Причина удаления блюда | STRING | G-F | Заказ |
| `SessionID` | ID кассовой смены | ID | G-F | Заказ |
| `SoldWithItem.Id` | ID позиции заказа основного блюда | ID | G-F | Заказ |
| `SourceOrderId` | ID заказа-источника | ID | G-F | Заказ |
| `SourceOrderNum` | Номер чека-источника | INTEGER | G-F | Заказ |
| `Storned` | Возврат чека | ENUM | G-F | Заказ |
| `TableNum` | Номер стола | INTEGER | G-F | Заказ |
| `UniqOrderId` | Чеков | INTEGER | -A- | Заказ |
| `UniqOrderId.Id` | ID заказа | ID | G-F | Заказ |
| `UniqOrderId.OrdersCount` | Заказов | AMOUNT | -A- | Заказ |
| `VatInvoice.DeletedInvoiceNumbers` | Номера удаленных счетов-фактур | STRING | G-F | Заказ, Оплата |
| `VatInvoice.InvoiceNumbers` | Номера счетов-фактур | STRING | G-F | Заказ, Оплата |
| `WaiterTeam.Id` | ID бригады официантов | ID_STRING | G-F | Заказ, Сотрудники |
| `WaiterTeam.Name` | Бригада официантов | STRING | G-F | Заказ, Сотрудники |
| `WriteoffReason` | Причина списания | STRING | G-F | Заказ |
| `Conception` | Концепция | STRING | G-F | Корпорация, Организация |
| `Conception.Code` | Код концепции | STRING | G-F | Корпорация, Организация |
| `Department` | Торговое предприятие | STRING | G-F | Корпорация, Организация |
| `Department.Category1` | Категория 1 | STRING | G-F | Корпорация |
| `Department.Category2` | Категория 2 | STRING | G-F | Корпорация |
| `Department.Category3` | Категория 3 | STRING | G-F | Корпорация |
| `Department.Category4` | Категория 4 | STRING | G-F | Корпорация |
| `Department.Category5` | Категория 5 | STRING | G-F | Корпорация |
| `Department.Code` | Код подразделения | STRING | G-F | Корпорация, Организация |
| `Department.Id` | ID подразделения | ID_STRING | G-F | Корпорация, Организация |
| `JurName` | Юридическое лицо | STRING | G-F | Корпорация, Организация |
| `LocalTax1.Sum` | Местный налог 1 | MONEY | -A- | НДС, Оплата |
| `LocalTax2.Sum` | Местный налог 2 | MONEY | -A- | НДС, Оплата |
| `LocalTax3.Sum` | Местный налог 3 | MONEY | -A- | НДС, Оплата |
| `LocalTax4.Sum` | Местный налог 4 | MONEY | -A- | НДС, Оплата |
| `LocalTax5.Sum` | Местный налог 5 | MONEY | -A- | НДС, Оплата |
| `VAT.Percent` | НДС(%) | PERCENT | GAF | НДС, Оплата |
| `VAT.SplitVat` | НДС платит гость | ENUM | G-F | НДС, Оплата |
| `VAT.Sum` | НДС по чекам(Сумма) | MONEY | -AF | НДС, Оплата |
| `discountWithoutVAT` | Сумма скидки без НДС не включенного в стоимость | MONEY | -A- | НДС, Оплата, Скидки/надбавки |
| `fullSum` | Сумма без НДС не включенного в стоимость | MONEY | -A- | НДС, Оплата, Скидки/надбавки |
| `sumAfterDiscountWithoutVAT` | Сумма со скидкой без НДС не включенного в стоимость | MONEY | -A- | НДС, Оплата, Скидки/надбавки |
| `CardNumber` | Номер карты оплаты | STRING | G-F | Оплата |
| `CardType` | Кредитная карта | STRING | G-F | Оплата |
| `CardTypeName` | Тип карты | STRING | G-F | Оплата |
| `CreditUser` | В кредит на... | STRING | G-F | Оплата, Сотрудники |
| `CreditUser.Company` | Компания-контрагент | STRING | G-F | Оплата, Сотрудники |
| `Currencies.Currency` | Валюта оплаты | STRING | G-F | Оплата |
| `Currencies.CurrencyRate` | Курс валюты оплаты | MONEY | G-F | Оплата |
| `Currencies.SumInCurrency` | Сумма в валюте оплаты / заказ | OBJECT | -A- | Оплата |
| `DiscountPercent` | Процент скидки | PERCENT | GAF | Оплата, Скидки/надбавки |
| `DiscountSum` | Сумма скидки | MONEY | -A- | Оплата, Скидки/надбавки |
| `DishDiscountSumInt` | Сумма со скидкой | MONEY | -A- | Оплата |
| `DishDiscountSumInt.average` | Средняя сумма заказа | MONEY | -A- | Оплата |
| `DishDiscountSumInt.averageByGuest` | Средняя выручка с гостя | MONEY | -A- | Оплата |
| `DishDiscountSumInt.averagePrice` | Средняя цена без НДС | MONEY | -A- | Оплата |
| `DishDiscountSumInt.averagePriceWithVAT` | Средняя цена | MONEY | -A- | Оплата |
| `DishDiscountSumInt.averageWithoutVAT` | Средняя сумма заказа без НДС | MONEY | -A- | Оплата |
| `DishDiscountSumInt.withoutVAT` | Сумма со скидкой без НДС | MONEY | -A- | Оплата |
| `DishSumInt` | Сумма без скидки | MONEY | -A- | Оплата |
| `DishSumInt.averagePriceWithVAT` | Средняя цена без скидки | MONEY | -A- | Оплата |
| `IncreasePercent` | Процент надбавки | PERCENT | GAF | Оплата, Скидки/надбавки |
| `IncreaseSum` | Сумма надбавки | MONEY | GAF | Оплата, Скидки/надбавки |
| `OperationType` | Операция | ENUM | G-F | Оплата |
| `PayTypes` | Тип оплаты | STRING | G-F | Оплата |
| `PayTypes.Combo` | Тип оплаты (комб.) | STRING | G-F | Оплата |
| `PayTypes.GUID` | ID типа оплаты | ID_STRING | G-F | Оплата |
| `PayTypes.Group` | Группа оплаты | ENUM | G-F | Оплата |
| `PayTypes.IsPrintCheque` | Фиск. тип оплаты | ENUM | G-F | Оплата |
| `PayTypes.VoucherNum` | Количество ваучеров | INTEGER | -A- | Оплата |
| `PaymentTransaction.Id` | ID проводки оплаты | STRING | G-F | Оплата |
| `PaymentTransaction.Ids` | ID проводок оплат (комб.) | STRING | G-F | Оплата |
| `PercentOfSummary.ByCol` | % по столбцу | PERCENT | -A- | Оплата |
| `PercentOfSummary.ByRow` | % по строке | PERCENT | -A- | Оплата |
| `CashLocation` | Расположение кассы | STRING | G-F | Организация |
| `CashRegisterName` | Касса | STRING | G-F | Организация |
| `CashRegisterName.CashRegisterSerialNumber` | Серийный номер ФР | STRING | G-F | Организация |
| `CashRegisterName.Number` | Номер кассы | INTEGER | G-F | Организация |
| `CookingPlace` | Место приготовления | STRING | G-F | Организация |
| `CookingPlace.Id` | ID места приготовления | ID_STRING | G-F | Организация |
| `RestaurantSection` | Отделение | STRING | G-F | Организация |
| `RestaurantSection.Id` | ID отделения | ID_STRING | G-F | Организация |
| `RestorauntGroup` | Группа | STRING | G-F | Организация |
| `RestorauntGroup.Id` | ID группы | ID | G-F | Организация |
| `Store.Id` | ID склада | ID_STRING | G-F | Организация |
| `Store.Name` | Со склада | STRING | G-F | Организация |
| `StoreTo` | На склад | STRING | G-F | Организация |
| `Cooking.PublicExternalData` | Публичные данные плагинов о приготовлении | STRING | G-F | Приготовление |
| `Cooking.PublicExternalData.Xml` | Публичные данные плагинов о приготовлении (XML) | STRING | G-F | Приготовление |
| `Cooking.ServeNumber` | Номер подачи | STRING | G-F | Приготовление |
| `ProductCostBase.MarkUp` | Наценка(%) | PERCENT | -A- | Себестоимость |
| `ProductCostBase.OneItem` | Себестоимость единицы | MONEY | -A- | Себестоимость |
| `ProductCostBase.Percent` | Себестоимость(%) | PERCENT | -A- | Себестоимость |
| `ProductCostBase.PercentWithoutVAT` | Себестоимость без НДС(%) | PERCENT | -A- | Себестоимость |
| `ProductCostBase.ProductCost` | Себестоимость | MONEY | -A- | Себестоимость |
| `ProductCostBase.Profit` | Наценка | MONEY | -A- | Себестоимость |
| `CouponInfo.Number` | Номер купона | STRING | G-F | Скидки/надбавки |
| `CouponInfo.Series` | Серия купона | STRING | G-F | Скидки/надбавки |
| `CouponInfos` | Серии и номера купонов | STRING | G-F | Скидки/надбавки |
| `AuthUser` | Авторизовал | STRING | G-F | Сотрудники |
| `AuthUser.Id` | ID авторизовавшего | ID_STRING | G-F | Сотрудники |
| `Card` | Карта авторизации | STRING | G-F | Сотрудники |
| `Cashier` | Кассир | STRING | G-F | Сотрудники |
| `Cashier.Code` | Табельный номер кассира | STRING | G-F | Сотрудники |
| `Cashier.Id` | ID кассира | ID_STRING | G-F | Сотрудники |
| `SessionNum` | Номер смены | INTEGER | G-F | Сотрудники |
| `WaiterName` | Официант блюда | STRING | G-F | Сотрудники |
| `WaiterName.ID` | ID официанта блюда | ID_STRING | G-F | Сотрудники |
| `WriteoffUser` | Списано на сотрудника | STRING | G-F | Сотрудники |
| `Counteragent.Name` | Контрагент | STRING | G-F | Счета |

## TRANSACTIONS (121)

| Поле | Название | Тип | G/A/F | Теги |
|---|---|---|---|---|
| `Account.Code` | Код счета | STRING | G-F | P&L, Счета |
| `Account.Group` | Группа счета | ENUM | G-F | P&L, Счета |
| `Account.Name` | Счет | STRING | G-F | P&L, Счета |
| `Account.Type` | Тип счета | ENUM | G-F | P&L, Счета |
| `Sum.PartOfTotalIncome` | % от общей выручки | PERCENT | -A- | P&L, Финансы |
| `Sum.ResignedSum` | Сумма | MONEY | -A- | P&L, Финансы |
| `Contr-Product.AlcoholClass` | Класс алкогольной продукции | STRING | G-F | Алкоголь, Корреспондент |
| `Contr-Product.AlcoholClass.Code` | Код класса алкогольной продукции | STRING | G-F | Алкоголь, Корреспондент |
| `Contr-Product.AlcoholClass.Group` | Группа алкогольной продукции | STRING | G-F | Алкоголь, Корреспондент |
| `Contr-Product.AlcoholClass.Type` | Тип алкогольной продукции | ENUM | G-F | Алкоголь, Корреспондент |
| `Product.AlcoholClass` | Класс алкогольной продукции | STRING | G-F | Алкоголь, Номенклатура |
| `Product.AlcoholClass.Code` | Код класса алкогольной продукции | STRING | G-F | Алкоголь, Номенклатура |
| `Product.AlcoholClass.Group` | Группа алкогольной продукции | STRING | G-F | Алкоголь, Номенклатура |
| `Product.AlcoholClass.Type` | Тип алкогольной продукции | ENUM | G-F | Алкоголь, Номенклатура |
| `DateSecondary.DateTimeTyped` | Дата и время проводки | DATETIME | G-F | Дата и время |
| `DateSecondary.DateTyped` | Дата проводки | DATE | G-F | Дата и время |
| `DateTime.DateTyped` | Учетный день | DATE | G-F | Дата и время |
| `DateTime.DayOfWeak` | День недели | STRING | G-F | Дата и время |
| `DateTime.Hour` | Час | STRING | G-F | Дата и время |
| `DateTime.Month` | Месяц | STRING | G-F | Дата и время |
| `DateTime.Quarter` | Квартал | STRING | G-F | Дата и время |
| `DateTime.Typed` | Дата и время | DATETIME | G-F | Дата и время |
| `DateTime.WeekInMonth` | Неделя месяца | STRING | G-F | Дата и время |
| `DateTime.WeekInYear` | Неделя года | STRING | G-F | Дата и время |
| `DateTime.Year` | Год | STRING | G-F | Дата и время |
| `InvoiceDate.Typed` | Дата входящего документа | DATE | G-F | Дата и время |
| `Account.IsCashFlowAccount` | Участвует ли счет в ДДС | ENUM | G-F | Движение денежных средств, Счета |
| `CashFlowCategory` | Статья ДДС | STRING | G-F | Движение денежных средств |
| `CashFlowCategory.Hierarchy` | Иерархия статей ДДС | STRING | G-F | Движение денежных средств |
| `CashFlowCategory.HierarchyLevel1` | Статья ДДС 1-го уровня | STRING | G-F | Движение денежных средств |
| `CashFlowCategory.HierarchyLevel2` | Статья ДДС 2-го уровня | STRING | G-F | Движение денежных средств |
| `CashFlowCategory.HierarchyLevel3` | Статья ДДС 3-го уровня | STRING | G-F | Движение денежных средств |
| `CashFlowCategory.Type` | Тип статьи ДДС | ENUM | G-F | Движение денежных средств |
| `Conception` | Концепция | STRING | G-F | Корпорация, Организация |
| `Conception.Code` | Код концепции | STRING | G-F | Корпорация, Организация |
| `Department` | Торговое предприятие | STRING | G-F | Корпорация |
| `Department.Category1` | Категория 1 | STRING | G-F | Корпорация |
| `Department.Category2` | Категория 2 | STRING | G-F | Корпорация |
| `Department.Category3` | Категория 3 | STRING | G-F | Корпорация |
| `Department.Category4` | Категория 4 | STRING | G-F | Корпорация |
| `Department.Category5` | Категория 5 | STRING | G-F | Корпорация |
| `Department.Code` | Код подразделения | STRING | G-F | Корпорация |
| `Department.JurPerson` | Юридическое лицо | STRING | G-F | Корпорация |
| `Session.CashRegister` | Касса | STRING | G-F | Корпорация |
| `Session.Group` | Группа | STRING | G-F | Корпорация |
| `Session.GroupId` | ID группы | ID_STRING | G-F | Корпорация |
| `Session.RestaurantSection` | Отделение | STRING | G-F | Корпорация |
| `Contr-Account.Code` | Код корр.счета | STRING | G-F | Корреспондент |
| `Contr-Account.Group` | Группа корр.счета | ENUM | G-F | Корреспондент |
| `Contr-Account.Name` | Корр.Счет/Склад | STRING | G-F | Корреспондент |
| `Contr-Account.Type` | Тип корр.счета | ENUM | G-F | Корреспондент |
| `Contr-Amount` | Корр.количество | AMOUNT | -A- | Корреспондент |
| `Contr-Product.AccountingCategory` | Корр.Бухгалтерская категория | STRING | G-F | Корреспондент |
| `Contr-Product.Category` | Корр.Категория номенклатуры | STRING | G-F | Корреспондент |
| `Contr-Product.Category.Id` | Корр.ID категории номенклатуры | ID_STRING | G-F | Корреспондент |
| `Contr-Product.CookingPlaceType` | Корр.Тип места приготовления | STRING | G-F | Корреспондент |
| `Contr-Product.Hierarchy` | Корр.Иерархия номенклатуры | STRING | G-F | Корреспондент |
| `Contr-Product.Id` | Корр.ID эл.номенклатуры | ID_STRING | G-F | Корреспондент |
| `Contr-Product.MeasureUnit` | Корр.Единица измерения | STRING | G-F | Корреспондент |
| `Contr-Product.Name` | Корр.Элемент номенклатуры | STRING | G-F | Корреспондент |
| `Contr-Product.Num` | Корр.Артикул элемента номенклатуры | STRING | G-F | Корреспондент |
| `Contr-Product.SecondParent` | Корр.Группа номенклатуры 2-го уровня | STRING | G-F | Корреспондент |
| `Contr-Product.Tags.IdsCombo` | Корр.ID пользовательских свойств (комб.) | STRING | G-F | Корреспондент |
| `Contr-Product.Tags.NamesCombo` | Корр.Пользовательские свойства (комб.) | STRING | G-F | Корреспондент |
| `Contr-Product.ThirdParent` | Корр.Группа номенклатуры 3-го уровня | STRING | G-F | Корреспондент |
| `Contr-Product.TopParent` | Корр.Группа номенклатуры 1-го уровня | STRING | G-F | Корреспондент |
| `Contr-Product.Type` | Корр.Тип элемента номенклатуры | ENUM | G-F | Корреспондент |
| `Amount` | Количество | AMOUNT | -A- | Номенклатура, ОСВ |
| `Amount.In` | Приход (кол-во) | AMOUNT | -A- | Номенклатура, ОСВ |
| `Amount.Out` | Расход (кол-во) | AMOUNT | -A- | Номенклатура, ОСВ |
| `Amount.StoreInOutTyped` | Оборот эл.номенклатуры | AMOUNT | -A- | Номенклатура, ОСВ |
| `DishSize.Id` | ID размера блюда | ID_STRING | G-F | Номенклатура |
| `DishSize.Name` | Размер блюда | STRING | G-F | Номенклатура |
| `DishSize.ShortName` | Код размера блюда | STRING | G-F | Номенклатура |
| `Product.AccountingCategory` | Бухгалтерская категория | STRING | G-F | Номенклатура |
| `Product.AvgSum` | Средняя цена | MONEY | -A- | Номенклатура |
| `Product.Category` | Категория номенклатуры | STRING | G-F | Номенклатура |
| `Product.Category.Id` | ID категории номенклатуры | ID_STRING | G-F | Номенклатура |
| `Product.CookingPlaceType` | Тип места приготовления | STRING | G-F | Номенклатура |
| `Product.Hierarchy` | Иерархия номенклатуры | STRING | G-F | Номенклатура |
| `Product.Id` | ID элемента номенклатуры | ID_STRING | G-F | Номенклатура |
| `Product.MeasureUnit` | Единица измерения | STRING | G-F | Номенклатура |
| `Product.Name` | Элемент номенклатуры | STRING | G-F | Номенклатура |
| `Product.Num` | Артикул элемента номенклатуры | STRING | G-F | Номенклатура |
| `Product.SecondParent` | Группа номенклатуры 2-го уровня | STRING | G-F | Номенклатура |
| `Product.Tag.Id` | ID пользовательского свойства | ID | G-F | Номенклатура |
| `Product.Tag.Name` | Пользовательское свойство | STRING | G-F | Номенклатура |
| `Product.Tags.IdsCombo` | ID пользовательских свойств (комб.) | STRING | G-F | Номенклатура |
| `Product.Tags.NamesCombo` | Пользовательские свойства (комб.) | STRING | G-F | Номенклатура |
| `Product.ThirdParent` | Группа номенклатуры 3-го уровня | STRING | G-F | Номенклатура |
| `Product.TopParent` | Группа номенклатуры 1-го уровня | STRING | G-F | Номенклатура |
| `Product.Type` | Тип элемента номенклатуры | ENUM | G-F | Номенклатура |
| `FinalBalance.Amount` | Конечный остаток товара | AMOUNT | -A- | ОСВ |
| `FinalBalance.Money` | Конечный денежный остаток | MONEY | -A- | ОСВ |
| `StartBalance.Amount` | Начальный остаток товара | AMOUNT | -A- | ОСВ |
| `StartBalance.Money` | Начальный денежный остаток | MONEY | -A- | ОСВ |
| `Sum.Incoming` | Сумма прихода | MONEY | -A- | ОСВ, Финансы |
| `Sum.Outgoing` | Сумма расхода | MONEY | -A- | ОСВ, Финансы |
| `PercentOfSummary.ByCol` | % по столбцу | PERCENT | -A- | Оплата |
| `PercentOfSummary.ByRow` | % по строке | PERCENT | -A- | Оплата |
| `Store` | Склад | STRING | G-F | Организация |
| `Account.AccountHierarchyFull` | Иерархия счета | STRING | G-F | Счета |
| `Account.AccountHierarchySecond` | Счет 2-го уровня | STRING | G-F | Счета |
| `Account.AccountHierarchyThird` | Счет 3-го уровня | STRING | G-F | Счета |
| `Account.AccountHierarchyTop` | Счет 1-го уровня | STRING | G-F | Счета |
| `Account.CounteragentType` | Тип контрагента | ENUM | G-F | Счета |
| `Account.Id` | ID счета | ID_STRING | G-F | Счета |
| `Account.StoreOrAccount` | Склад/счет | ENUM | G-F | Счета |
| `Counteragent.Id` | ID контрагента | ID_STRING | G-F | Счета |
| `Counteragent.Name` | Контрагент | STRING | G-F | Счета |
| `Comment` | Комментарий | STRING | G-F | Транзакция |
| `Document` | Номер документа | STRING | G-F | Транзакция |
| `InvoiceNumber` | Номер входящего документа | STRING | --F | Транзакция |
| `OrderId` | ID заказа | ID | G-F | Транзакция |
| `OrderNum` | Номер заказа | STRING | G-F | Транзакция |
| `TransactionSide` | Дебет/Кредит | ENUM | G-F | Транзакция |
| `TransactionType` | Тип транзакции | ENUM | G-F | Транзакция |
| `TransactionType.Code` | Код транзакции | OBJECT | G-F | Транзакция |
| `Sum.PartOfIncome` | % от выручки | PERCENT | -A- | Финансы |
| `Sum.PartOfSummaryByCol` | % суммы от итога по столбцам | PERCENT | -A- | Финансы |
| `Sum.PartOfSummaryByRow` | % суммы от итога по строкам | PERCENT | -A- | Финансы |

## DELIVERIES (285)

| Поле | Название | Тип | G/A/F | Теги |
|---|---|---|---|---|
| `CookingPlaceType` | Тип места приготовления | STRING | G-F | Блюда |
| `DeletedWithWriteoff` | Блюдо удалено | ENUM | G-F | Блюда |
| `DishCategory` | Категория блюда | STRING | G-F | Блюда |
| `DishCategory.Accounting` | Бухгалтерская категория блюда | STRING | G-F | Блюда |
| `DishCategory.Accounting.Id` | ID бухгалтерской категории блюда | ID | G-F | Блюда |
| `DishCategory.Id` | ID категории блюда | ID_STRING | G-F | Блюда |
| `DishCode` | Код блюда | STRING | G-F | Блюда |
| `DishCode.Quick` | Код быстрого набора блюда | STRING | G-F | Блюда |
| `DishForeignName` | Наименование блюда на иностранном языке | STRING | G-F | Блюда |
| `DishFullName` | Полное наименование блюда | STRING | G-F | Блюда |
| `DishGroup` | Группа блюда | STRING | G-F | Блюда |
| `DishGroup.Hierarchy` | Иерархия блюда | STRING | G-F | Блюда |
| `DishGroup.Id` | ID группы блюда | ID | G-F | Блюда |
| `DishGroup.Num` | Код группы блюда | STRING | G-F | Блюда |
| `DishGroup.SecondParent` | Группа блюда 2-го уровня | STRING | G-F | Блюда |
| `DishGroup.ThirdParent` | Группа блюда 3-го уровня | STRING | G-F | Блюда |
| `DishGroup.TopParent` | Группа блюда 1-го уровня | STRING | G-F | Блюда |
| `DishId` | ID блюда | ID_STRING | G-F | Блюда |
| `DishMeasureUnit` | Единица измерения | STRING | G-F | Блюда |
| `DishName` | Блюдо | STRING | G-F | Блюда |
| `DishSize.Id` | ID размера блюда | ID_STRING | G-F | Блюда |
| `DishSize.Name` | Размер блюда | STRING | G-F | Блюда |
| `DishSize.Priority` | Порядковый номер размера блюда | INTEGER | G-F | Блюда |
| `DishSize.Scale.Id` | ID шкалы размеров блюда | ID | G-F | Блюда |
| `DishSize.Scale.Name` | Шкала размеров блюда | STRING | G-F | Блюда |
| `DishSize.ShortName` | Код размера блюда | STRING | G-F | Блюда |
| `DishTag.Id` | ID пользовательского свойства | ID | G-F | Блюда |
| `DishTag.Name` | Пользовательское свойство | STRING | G-F | Блюда |
| `DishTags.IdsCombo` | ID пользовательских свойств (комб.) | STRING | G-F | Блюда |
| `DishTags.NamesCombo` | Пользовательские свойства (комб.) | STRING | G-F | Блюда |
| `DishTaxCategory.Id` | ID налоговой категории | ID | G-F | Блюда |
| `DishTaxCategory.Name` | Налоговая категория | STRING | G-F | Блюда |
| `DishType` | Тип товара | ENUM | G-F | Блюда |
| `ItemSaleEventDiscountType` | Наименование скидки, надбавки | STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboAmount` | Количество Комбо | INTEGER | -A- | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboGroupId` | ID Шага Комбо | ID_STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboGroupName` | Шаг Комбо | STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboId` | ID Комбо | ID_STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboName` | Название Комбо | STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboSizeId` | ID размера Комбо | ID_STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.ComboSizeName` | Размер Комбо | STRING | G-F | Блюда, Скидки/надбавки |
| `ItemSaleEventDiscountType.DiscountAmount` | Колич. блюд со скидкой | AMOUNT | -A- | Блюда, Скидки/надбавки |
| `SoldWithDish` | Продано с блюдом | STRING | G-F | Блюда |
| `SoldWithDish.Id` | ID основного блюда | ID_STRING | G-F | Блюда |
| `Bonus.CardNumber` | Номер бонусной карты | STRING | G-F | Бонусы |
| `Bonus.Sum` | Сумма бонуса | MONEY | -A- | Бонусы |
| `Bonus.Type` | Тип бонуса | STRING | G-F | Бонусы |
| `IncentiveSumBase.Sum` | Мотивационный бонус | MONEY | -A- | Бонусы |
| `Cooking.Cooking1Duration.Avg` | Продолжительность приготовления 1 (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.Cooking2Duration.Avg` | Продолжительность приготовления 2 (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.Cooking3Duration.Avg` | Продолжительность приготовления 3 (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.Cooking4Duration.Avg` | Продолжительность приготовления 4 (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.CookingDuration.Avg` | Продолжительность приготовления (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.CookingLateTime.Avg` | Опоздание приготовления (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.FeedLateTime.Avg` | Опоздание подачи (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.GuestWaitTime.Avg` | Продолжительность ожидания гостя (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.KitchenTime.Avg` | Продолжительность работы кухни (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.ServeTime.Avg` | Продолжительность подачи гостю (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Cooking.StartDelayTime.Avg` | Задержка начала приготовления (средняя) | DURATION_IN_SECONDS | -A- | Временные интервалы, Приготовление |
| `Delivery.DelayAvg` | Ср.опоздание доставки(мин) | AMOUNT | -A- | Временные интервалы, Доставка |
| `Delivery.WayDurationAvg` | Ср.время в пути(мин) | AMOUNT | -A- | Временные интервалы, Доставка |
| `Delivery.WayDurationSum` | Сумм.время в пути(мин) | INTEGER | -A- | Временные интервалы, Доставка |
| `CloseTime` | Время закрытия | DATETIME | G-F | Время, Заказ |
| `CloseTime.Minutes15` | 15-минутный интервал закрытия | STRING | G-F | Время |
| `DayOfWeekOpen` | День недели | STRING | G-F | Время |
| `Delivery.ActualTime` | Фактическое время доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.BillTime` | Время печати накладной | DATETIME | G-F | Время, Доставка |
| `Delivery.CloseTime` | Время закрытия доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.ConfirmTime` | Время подтверждения доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.CookingFinishTime` | Время окончания приготовления | DATETIME | G-F | Время, Доставка, Приготовление |
| `Delivery.CookingToSendDuration` | Длит: посл.серв.печать-отправка | INTEGER | -A- | Время, Доставка |
| `Delivery.Delay` | Опоздание доставки(мин) | INTEGER | G-F | Время, Доставка |
| `Delivery.DiffBetweenActualDeliveryTimeAndPredictedDeliveryTime` | Отклонение от сроков доставки, фактическое от прогнозируемого (мин) | INTEGER | G-F | Время, Доставка |
| `Delivery.ExpectedTime` | Планируемое время доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.PackedTime` | Время окончания сборки доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.PredictedCookingCompleteTime` | Прогнозируемое время окончания готовки заказа | DATETIME | G-F | Время, Доставка |
| `Delivery.PredictedDeliveryTime` | Прогнозируемое время доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.PrintTime` | Время печати доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.SendTime` | Время отправки доставки | DATETIME | G-F | Время, Доставка |
| `Delivery.WayDuration` | Время в пути(мин) | INTEGER | G-F | Время, Доставка |
| `DishServicePrintTime` | Сервисная печать блюда | DATETIME | G-F | Время |
| `DishServicePrintTime.Max` | Сервисная печать последнего блюда | DATETIME | -A- | Время |
| `DishServicePrintTime.OpenToLastPrintDuration` | Длит: откр.-посл.серв.печать | INTEGER | -A- | Время |
| `HourClose` | Час закрытия | STRING | G-F | Время |
| `HourOpen` | Час открытия | STRING | G-F | Время |
| `Mounth` | Месяц | STRING | G-F | Время |
| `OpenDate.Typed` | Учетный день | DATE | G-F | Время |
| `OpenTime` | Время открытия | DATETIME | G-F | Время, Заказ |
| `OpenTime.Minutes15` | 15-минутный интервал открытия | STRING | G-F | Время |
| `OrderTime.AverageOrderTime` | Ср.время обсл.(мин) | AMOUNT | -A- | Время, Заказ |
| `OrderTime.AveragePrechequeTime` | Ср.время в пречеке (мин) | AMOUNT | -A- | Время, Заказ |
| `OrderTime.OrderLength` | Время обслуживания (мин) | INTEGER | G-F | Время, Заказ |
| `OrderTime.OrderLengthSum` | Время обсл.сумм.(мин) | INTEGER | -A- | Время, Заказ |
| `OrderTime.PrechequeLength` | Время в пречеке (мин) | INTEGER | G-F | Время, Заказ |
| `PrechequeTime` | Время пречека | DATETIME | G-F | Время, Заказ |
| `QuarterOpen` | Квартал | STRING | G-F | Время |
| `WeekInMonthOpen` | Неделя месяца | STRING | G-F | Время |
| `WeekInYearOpen` | Неделя года | STRING | G-F | Время |
| `YearOpen` | Год | STRING | G-F | Время |
| `CardOwner` | Владелец карты гостя | STRING | G-F | Гости |
| `Delivery.CustomerCardNumber` | Номер карты клиента | STRING | G-F | Гости, Доставка, Клиент доставки |
| `Delivery.CustomerCardType` | Тип карты клиента | STRING | G-F | Гости, Доставка, Клиент доставки |
| `Delivery.CustomerComment` | Комментарий к клиенту | STRING | G-F | Гости, Доставка |
| `Delivery.CustomerCreatedDateTyped` | Дата создания клиента | DATE | G-F | Гости, Доставка, Клиент доставки |
| `Delivery.CustomerMarketingSource` | Реклама клиента | STRING | G-F | Гости, Доставка, Клиент доставки |
| `Delivery.CustomerPhone` | Телефон клиента | STRING | G-F | Гости, Доставка, Клиент доставки |
| `GuestNum` | Количество гостей | AMOUNT | GAF | Гости |
| `GuestNum.Avg` | Ср.кол-во гостей на чек | AMOUNT | -A- | Гости |
| `OrderDiscount.GuestCard` | Гостевая карта | STRING | G-F | Гости, Скидки/надбавки |
| `OrderDiscount.Type` | Тип скидки | STRING | G-F | Гости, Скидки/надбавки |
| `OrderDiscount.Type.IDs` | ID типов скидок | STRING | G-F | Гости, Скидки/надбавки |
| `OrderIncrease.Type` | Тип надбавки | STRING | G-F | Гости, Скидки/надбавки |
| `OrderIncrease.Type.IDs` | ID типов надбавок | STRING | G-F | Гости, Скидки/надбавки |
| `PriceCategory` | Ценовая категория клиента | STRING | G-F | Гости, Скидки/надбавки |
| `PriceCategoryCard` | ЦК номер карты | STRING | G-F | Гости, Скидки/надбавки |
| `PriceCategoryDiscountCardOwner` | ЦК владелец карты | STRING | G-F | Гости, Скидки/надбавки |
| `PriceCategoryUserCardOwner` | ЦК контрагент | STRING | G-F | Гости, Скидки/надбавки |
| `Delivery.Address` | Адрес | STRING | G-F | Доставка |
| `Delivery.AggregatedAvgCourierMark` | Средняя оценка курьера, % | AMOUNT | -A- | Доставка, Отзывы клиентов |
| `Delivery.AggregatedAvgFoodMark` | Средняя оценка кухни, % | AMOUNT | -A- | Доставка, Отзывы клиентов |
| `Delivery.AggregatedAvgMark` | Средняя оценка доставки, % | AMOUNT | -A- | Доставка, Отзывы клиентов |
| `Delivery.AggregatedAvgOperatorMark` | Средняя оценка оператора, % | AMOUNT | -A- | Доставка, Отзывы клиентов |
| `Delivery.AvgCourierMark` | Оценка курьера, % | AMOUNT | G-F | Доставка, Отзывы клиентов |
| `Delivery.AvgFoodMark` | Оценка кухни, % | AMOUNT | G-F | Доставка, Отзывы клиентов |
| `Delivery.AvgMark` | Оценка доставки, % | AMOUNT | G-F | Доставка, Отзывы клиентов |
| `Delivery.AvgOperatorMark` | Оценка оператора, % | AMOUNT | G-F | Доставка, Отзывы клиентов |
| `Delivery.CancelCause` | Причина отмены доставки | STRING | G-F | Доставка |
| `Delivery.CancelComment` | Комментарий к отмене доставки | STRING | G-F | Доставка |
| `Delivery.City` | Город | STRING | G-F | Доставка |
| `Delivery.Courier` | Курьер | STRING | G-F | Доставка |
| `Delivery.Courier.Id` | ID курьера | STRING | G-F | Доставка |
| `Delivery.CustomerName` | ФИО клиента | STRING | G-F | Доставка |
| `Delivery.CustomerOpinionComment` | Отзыв клиента | STRING | G-F | Доставка, Отзывы клиентов |
| `Delivery.DeliveryComment` | Комментарий к доставке | STRING | G-F | Доставка |
| `Delivery.DeliveryOperator` | Оператор доставки | STRING | G-F | Доставка |
| `Delivery.DeliveryOperator.Id` | ID оператора доставки | STRING | G-F | Доставка |
| `Delivery.EcsService` | Курьерская служба | STRING | G-F | Доставка |
| `Delivery.Email` | e-mail доставки | STRING | G-F | Доставка, Клиент доставки |
| `Delivery.ExternalCartographyId` | Идентификатор адреса | STRING | G-F | Доставка |
| `Delivery.Id` | ID доставки | ID | G-F | Доставка |
| `Delivery.Index` | Индекс адреса | STRING | G-F | Доставка |
| `Delivery.IsAsap` | Как можно скорее | ENUM | G-F | Доставка |
| `Delivery.IsDelivery` | Доставка | ENUM | G-F | Доставка |
| `Delivery.Line1` | Куда везти | STRING | G-F | Доставка |
| `Delivery.Line2` | Детали адреса | STRING | G-F | Доставка |
| `Delivery.MarketingSource` | Реклама | STRING | G-F | Доставка |
| `Delivery.Number` | Номер доставки | INTEGER | G-F | Доставка |
| `Delivery.Phone` | Телефон доставки | STRING | G-F | Доставка, Клиент доставки |
| `Delivery.Region` | Район | STRING | G-F | Доставка |
| `Delivery.ServiceType` | Тип доставки | ENUM | G-F | Доставка |
| `Delivery.SourceKey` | Источник доставки | STRING | G-F | Доставка |
| `Delivery.Street` | Улица | STRING | G-F | Доставка |
| `Delivery.Zone` | Зона доставки | STRING | G-F | Доставка |
| `Banquet` | Банкет | ENUM | G-F | Заказ |
| `Comment` | Комментарий к блюду | STRING | G-F | Заказ |
| `DeletionComment` | Комментарий к удалению блюда | STRING | G-F | Заказ |
| `DishAmountInt` | Количество блюд | AMOUNT | GAF | Заказ |
| `DishAmountInt.PerOrder` | Ср. количество блюд на чек | AMOUNT | -A- | Заказ |
| `DishReturnSum` | Сумма возврата | MONEY | GAF | Заказ |
| `DishReturnSum.withoutVAT` | Сумма возврата без НДС | MONEY | -A- | Заказ |
| `ExternalNumber` | Внешний номер заказа | STRING | G-F | Заказ |
| `FiscalChequeNumber` | Номера фиск. чеков | STRING | G-F | Заказ |
| `GroupOrderId` | ID группового заказа | ID | G-F | Заказ |
| `GroupOrderNum` | Номер группового чека | INTEGER | G-F | Заказ |
| `ItemSaleEvent.Id` | ID позиции заказа | ID | G-F | Заказ |
| `NonCashPaymentType` | Безналичный тип оплаты | STRING | G-F | Заказ |
| `NonCashPaymentType.DocumentType` | Тип документа списания | ENUM | G-F | Заказ |
| `OrderComment` | Комментарий заказа | STRING | G-F | Заказ |
| `OrderDeleted` | Заказ удален | ENUM | G-F | Заказ |
| `OrderItems` | Позиций чека | INTEGER | -A- | Заказ |
| `OrderNum` | Номер чека | INTEGER | GAF | Заказ |
| `OrderServiceType` | Режим обслуживания | ENUM | G-F | Заказ |
| `OrderType` | Тип заказа | STRING | G-F | Заказ |
| `OrderType.Id` | ID типа заказа | ID_STRING | G-F | Заказ |
| `OrderWaiter.Id` | ID официанта заказа | ID_STRING | G-F | Заказ, Сотрудники |
| `OrderWaiter.Name` | Официант заказа | STRING | G-F | Заказ, Сотрудники |
| `OriginName` | Источник заказа | STRING | G-F | Заказ |
| `PayableAmountInt` | Количество платных блюд | AMOUNT | GAF | Заказ |
| `PublicExternalData` | Публичные данные плагинов | STRING | G-F | Заказ |
| `PublicExternalData.Xml` | Публичные данные плагинов (XML) | STRING | G-F | Заказ |
| `RemovalType` | Причина удаления блюда | STRING | G-F | Заказ |
| `SessionID` | ID кассовой смены | ID | G-F | Заказ |
| `SoldWithItem.Id` | ID позиции заказа основного блюда | ID | G-F | Заказ |
| `SourceOrderId` | ID заказа-источника | ID | G-F | Заказ |
| `SourceOrderNum` | Номер чека-источника | INTEGER | G-F | Заказ |
| `Storned` | Возврат чека | ENUM | G-F | Заказ |
| `TableNum` | Номер стола | INTEGER | G-F | Заказ |
| `UniqOrderId` | Чеков | INTEGER | -A- | Заказ |
| `UniqOrderId.Id` | ID заказа | ID | G-F | Заказ |
| `UniqOrderId.OrdersCount` | Заказов | AMOUNT | -A- | Заказ |
| `VatInvoice.DeletedInvoiceNumbers` | Номера удаленных счетов-фактур | STRING | G-F | Заказ, Оплата |
| `VatInvoice.InvoiceNumbers` | Номера счетов-фактур | STRING | G-F | Заказ, Оплата |
| `WaiterTeam.Id` | ID бригады официантов | ID_STRING | G-F | Заказ, Сотрудники |
| `WaiterTeam.Name` | Бригада официантов | STRING | G-F | Заказ, Сотрудники |
| `WriteoffReason` | Причина списания | STRING | G-F | Заказ |
| `Conception` | Концепция | STRING | G-F | Корпорация, Организация |
| `Conception.Code` | Код концепции | STRING | G-F | Корпорация, Организация |
| `Department` | Торговое предприятие | STRING | G-F | Корпорация, Организация |
| `Department.Category1` | Категория 1 | STRING | G-F | Корпорация |
| `Department.Category2` | Категория 2 | STRING | G-F | Корпорация |
| `Department.Category3` | Категория 3 | STRING | G-F | Корпорация |
| `Department.Category4` | Категория 4 | STRING | G-F | Корпорация |
| `Department.Category5` | Категория 5 | STRING | G-F | Корпорация |
| `Department.Code` | Код подразделения | STRING | G-F | Корпорация, Организация |
| `Department.Id` | ID подразделения | ID_STRING | G-F | Корпорация, Организация |
| `JurName` | Юридическое лицо | STRING | G-F | Корпорация, Организация |
| `LocalTax1.Sum` | Местный налог 1 | MONEY | -A- | НДС, Оплата |
| `LocalTax2.Sum` | Местный налог 2 | MONEY | -A- | НДС, Оплата |
| `LocalTax3.Sum` | Местный налог 3 | MONEY | -A- | НДС, Оплата |
| `LocalTax4.Sum` | Местный налог 4 | MONEY | -A- | НДС, Оплата |
| `LocalTax5.Sum` | Местный налог 5 | MONEY | -A- | НДС, Оплата |
| `VAT.Percent` | НДС(%) | PERCENT | GAF | НДС, Оплата |
| `VAT.SplitVat` | НДС платит гость | ENUM | G-F | НДС, Оплата |
| `VAT.Sum` | НДС по чекам(Сумма) | MONEY | -AF | НДС, Оплата |
| `discountWithoutVAT` | Сумма скидки без НДС не включенного в стоимость | MONEY | -A- | НДС, Оплата, Скидки/надбавки |
| `fullSum` | Сумма без НДС не включенного в стоимость | MONEY | -A- | НДС, Оплата, Скидки/надбавки |
| `sumAfterDiscountWithoutVAT` | Сумма со скидкой без НДС не включенного в стоимость | MONEY | -A- | НДС, Оплата, Скидки/надбавки |
| `CardNumber` | Номер карты оплаты | STRING | G-F | Оплата |
| `CardType` | Кредитная карта | STRING | G-F | Оплата |
| `CardTypeName` | Тип карты | STRING | G-F | Оплата |
| `CreditUser` | В кредит на... | STRING | G-F | Оплата, Сотрудники |
| `CreditUser.Company` | Компания-контрагент | STRING | G-F | Оплата, Сотрудники |
| `Currencies.Currency` | Валюта оплаты | STRING | G-F | Оплата |
| `Currencies.CurrencyRate` | Курс валюты оплаты | MONEY | G-F | Оплата |
| `Currencies.SumInCurrency` | Сумма в валюте оплаты / заказ | OBJECT | -A- | Оплата |
| `DiscountPercent` | Процент скидки | PERCENT | GAF | Оплата, Скидки/надбавки |
| `DiscountSum` | Сумма скидки | MONEY | -A- | Оплата, Скидки/надбавки |
| `DishDiscountSumInt` | Сумма со скидкой | MONEY | -A- | Оплата |
| `DishDiscountSumInt.average` | Средняя сумма заказа | MONEY | -A- | Оплата |
| `DishDiscountSumInt.averageByGuest` | Средняя выручка с гостя | MONEY | -A- | Оплата |
| `DishDiscountSumInt.averagePrice` | Средняя цена без НДС | MONEY | -A- | Оплата |
| `DishDiscountSumInt.averagePriceWithVAT` | Средняя цена | MONEY | -A- | Оплата |
| `DishDiscountSumInt.averageWithoutVAT` | Средняя сумма заказа без НДС | MONEY | -A- | Оплата |
| `DishDiscountSumInt.withoutVAT` | Сумма со скидкой без НДС | MONEY | -A- | Оплата |
| `DishSumInt` | Сумма без скидки | MONEY | -A- | Оплата |
| `DishSumInt.averagePriceWithVAT` | Средняя цена без скидки | MONEY | -A- | Оплата |
| `IncreasePercent` | Процент надбавки | PERCENT | GAF | Оплата, Скидки/надбавки |
| `IncreaseSum` | Сумма надбавки | MONEY | GAF | Оплата, Скидки/надбавки |
| `OperationType` | Операция | ENUM | G-F | Оплата |
| `PayTypes` | Тип оплаты | STRING | G-F | Оплата |
| `PayTypes.Combo` | Тип оплаты (комб.) | STRING | G-F | Оплата |
| `PayTypes.GUID` | ID типа оплаты | ID_STRING | G-F | Оплата |
| `PayTypes.Group` | Группа оплаты | ENUM | G-F | Оплата |
| `PayTypes.IsPrintCheque` | Фиск. тип оплаты | ENUM | G-F | Оплата |
| `PayTypes.VoucherNum` | Количество ваучеров | INTEGER | -A- | Оплата |
| `PaymentTransaction.Id` | ID проводки оплаты | STRING | G-F | Оплата |
| `PaymentTransaction.Ids` | ID проводок оплат (комб.) | STRING | G-F | Оплата |
| `PercentOfSummary.ByCol` | % по столбцу | PERCENT | -A- | Оплата |
| `PercentOfSummary.ByRow` | % по строке | PERCENT | -A- | Оплата |
| `CashLocation` | Расположение кассы | STRING | G-F | Организация |
| `CashRegisterName` | Касса | STRING | G-F | Организация |
| `CashRegisterName.CashRegisterSerialNumber` | Серийный номер ФР | STRING | G-F | Организация |
| `CashRegisterName.Number` | Номер кассы | INTEGER | G-F | Организация |
| `CookingPlace` | Место приготовления | STRING | G-F | Организация |
| `CookingPlace.Id` | ID места приготовления | ID_STRING | G-F | Организация |
| `RestaurantSection` | Отделение | STRING | G-F | Организация |
| `RestaurantSection.Id` | ID отделения | ID_STRING | G-F | Организация |
| `RestorauntGroup` | Группа | STRING | G-F | Организация |
| `RestorauntGroup.Id` | ID группы | ID | G-F | Организация |
| `Store.Id` | ID склада | ID_STRING | G-F | Организация |
| `Store.Name` | Со склада | STRING | G-F | Организация |
| `StoreTo` | На склад | STRING | G-F | Организация |
| `Cooking.PublicExternalData` | Публичные данные плагинов о приготовлении | STRING | G-F | Приготовление |
| `Cooking.PublicExternalData.Xml` | Публичные данные плагинов о приготовлении (XML) | STRING | G-F | Приготовление |
| `Cooking.ServeNumber` | Номер подачи | STRING | G-F | Приготовление |
| `ProductCostBase.MarkUp` | Наценка(%) | PERCENT | -A- | Себестоимость |
| `ProductCostBase.OneItem` | Себестоимость единицы | MONEY | -A- | Себестоимость |
| `ProductCostBase.Percent` | Себестоимость(%) | PERCENT | -A- | Себестоимость |
| `ProductCostBase.PercentWithoutVAT` | Себестоимость без НДС(%) | PERCENT | -A- | Себестоимость |
| `ProductCostBase.ProductCost` | Себестоимость | MONEY | -A- | Себестоимость |
| `ProductCostBase.Profit` | Наценка | MONEY | -A- | Себестоимость |
| `CouponInfo.Number` | Номер купона | STRING | G-F | Скидки/надбавки |
| `CouponInfo.Series` | Серия купона | STRING | G-F | Скидки/надбавки |
| `CouponInfos` | Серии и номера купонов | STRING | G-F | Скидки/надбавки |
| `AuthUser` | Авторизовал | STRING | G-F | Сотрудники |
| `AuthUser.Id` | ID авторизовавшего | ID_STRING | G-F | Сотрудники |
| `Card` | Карта авторизации | STRING | G-F | Сотрудники |
| `Cashier` | Кассир | STRING | G-F | Сотрудники |
| `Cashier.Code` | Табельный номер кассира | STRING | G-F | Сотрудники |
| `Cashier.Id` | ID кассира | ID_STRING | G-F | Сотрудники |
| `SessionNum` | Номер смены | INTEGER | G-F | Сотрудники |
| `WaiterName` | Официант блюда | STRING | G-F | Сотрудники |
| `WaiterName.ID` | ID официанта блюда | ID_STRING | G-F | Сотрудники |
| `WriteoffUser` | Списано на сотрудника | STRING | G-F | Сотрудники |
| `Counteragent.Name` | Контрагент | STRING | G-F | Счета |
