export const deliveryAddressLimit = 452;

export const fields = [
  ['name', 'Ваш Instagram або ім’я', 'text', 100],
  ['phone', 'Телефон замовника', 'tel', 30],
  ['recipientType', 'Хто отримає квіти?', 'select', 10],
  ['recipient', 'Ім’я отримувача', 'text', 100],
  ['recipientPhone', 'Телефон отримувача', 'tel', 30],
  ['budgetMin', 'Бюджет від, грн', 'text', 8],
  ['budgetMax', 'Бюджет до, грн', 'text', 8],
  ['wishes', 'Побажання до букета', 'text', 500],
  ['orderTotal', 'Вартість букета, грн', 'text', 11],
  ['deliveryFee', 'Вартість доставки, грн', 'text', 11],
  ['internalNote', 'Внутрішня примітка', 'text', 1000],
  ['bouquetPhoto', 'Фото букета', 'text', 90000],
  ['bouquet', 'Букет або побажання', 'text', 300],
  ['method', 'Отримання', 'select', 20],
  ['addressToConfirm', 'Уточнення адреси', 'select', 3],
  ['address', 'Адреса доставки', 'text', deliveryAddressLimit],
  ['addressExtra', 'Квартира, під’їзд, поверх', 'text', 150],
  ['mapPin', 'Посилання на мітку доставки', 'url', 600],
  ['date', 'Дата отримання', 'date', 10],
  ['time', 'Бажаний час', 'time', 5],
  ['cardChoice', 'Додати листівку', 'select', 5],
  ['card', 'Текст листівки', 'text', 300],
  ['comment', 'Коментар', 'text', 500],
  ['consent', 'Згода на обробку даних', 'select', 5],
] as const;

export type Details = Partial<Record<(typeof fields)[number][0], string>>;
export const addressConfirmation = 'Уточнити в отримувача';
export const stages = {
  draft: 'Чернетка для клієнта', new: 'Нове', confirmed: 'Підтверджене',
  completed: 'Виконане', cancelled: 'Скасоване',
};
export const channels = {
  unknown: 'Не вказано', instagram: 'Інстаграм', viber: 'Вайбер', website: 'Сайт',
  maps: 'Google Maps', google: 'Google пошук', shop: 'Квіткарня', phone: 'Телефон', recommendation: 'Рекомендація', other: 'Інше',
};
export const customerTypes = { unknown: 'Не вказано', first: 'Новий', repeat: 'Постійний' };
export const payments = { unpaid: 'Неоплачене', partial: 'Оплачено частково', paid: 'Оплачене повністю' };

export type Order = {
  id: string;
  order_number?: number;
  created_at?: string;
  details: Details;
  stage: keyof typeof stages;
  channel: keyof typeof channels;
  customer_type: keyof typeof customerTypes;
  payment: keyof typeof payments;
  advance: number | null;
  seen: boolean;
  share_token: string | null;
  revision: number;
};
