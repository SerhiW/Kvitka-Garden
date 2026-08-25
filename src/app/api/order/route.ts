import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, phone, bouquet, address, comment } = body;

    if (!name || !phone) {
      return NextResponse.json(
        { error: "Будь ласка, вкажіть ім'я та номер телефону" },
        { status: 400 }
      );
    }

    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      console.error('TELEGRAM_BOT_TOKEN або TELEGRAM_CHAT_ID не вказані в .env');
      return NextResponse.json(
        { error: 'Помилка конфігурації сервера' },
        { status: 500 }
      );
    }

    const message = `
💐 <b>НОВЕ ЗАМОВЛЕННЯ | KVITKA GARDEN</b>

👤 <b>Клієнт:</b> ${name}
📞 <b>Телефон:</b> <a href="tel:${phone}">${phone}</a>
🌹 <b>Букет/Товар:</b> ${bouquet || 'Не вказано'}
📍 <b>Адреса доставки:</b> ${address || 'Самовивіз / уточнюється'}
💬 <b>Коментар:</b> ${comment || 'Без коментаря'}
📅 <b>Дата замовлення:</b> ${new Date().toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' })}
    `.trim();

    const telegramRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML',
      }),
    });

    if (!telegramRes.ok) {
      const errorData = await telegramRes.json();
      console.error('Telegram API Error:', errorData);
      throw new Error('Не вдалося надіслати повідомлення в Telegram');
    }

    return NextResponse.json({ success: true, message: 'Замовлення прийнято!' });
  } catch (error) {
    console.error('API Order Error:', error);
    return NextResponse.json(
      { error: 'Не вдалося відправити замовлення. Спробуйте пізніше.' },
      { status: 500 }
    );
  }
}