import nodemailer from 'nodemailer';

const RELAY_KEY = process.env.MAIL_RELAY_KEY || 'civitech-relay-9f3a2c';

export default async (request) => {
  if (request.method !== 'POST') {
    return Response.json({ message: 'Method not allowed' }, { status: 405 });
  }
  if (request.headers.get('x-relay-key') !== RELAY_KEY) {
    return Response.json({ message: 'Unauthorized mail relay' }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: 'Invalid JSON' }, { status: 400 });
  }

  const { user, pass, from, to, subject, text, html, attachments } = body || {};
  if (!user || !pass || !to) {
    return Response.json({ message: 'Missing mail fields' }, { status: 400 });
  }

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    requireTLS: true,
    family: 4,
    auth: { user, pass },
    connectionTimeout: 12000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });

  try {
    await transporter.sendMail({
      from: from || user,
      to,
      subject: subject || 'Quotation',
      text: text || '',
      html: html || undefined,
      attachments: (attachments || []).map((a) => ({
        filename: a.filename || 'quotation.pdf',
        content: Buffer.from(a.contentBase64 || '', 'base64'),
        contentType: a.contentType || 'application/pdf',
      })),
    });
    return Response.json({ ok: true });
  } catch (err) {
    const message = err?.response || err?.message || 'Failed to send email';
    return Response.json({ message: String(message).slice(0, 500) }, { status: 502 });
  }
};
