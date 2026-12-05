// Purpose: Send the booking confirmation email with Nodemailer
const nodemailer = require("nodemailer");
const { BRAND_NAME, BOOKING_CONFIRMATION } = require("../../client/src/config/brand.json");

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: Number(process.env.EMAIL_PORT) || 587,
  secure: false, // true only for port 465
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
});

// Basic escaping so event names can't break the HTML
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const sendBookingEmail = async ({ to, name, event, booking }) => {
  const when = new Date(event.date).toLocaleString("en-IN", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });

  const html = `
  <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:520px;margin:auto;background:#fff5fa;border-radius:20px;padding:28px;border:2px solid #f9c6dd;">
    <h1 style="text-align:center;color:#e0679c;margin:0;">🎟️ ${BRAND_NAME}</h1>
    <p style="text-align:center;color:#8a6a9a;margin-top:4px;">${BOOKING_CONFIRMATION} 🎉</p>
    <div style="background:#ffffff;border-radius:16px;padding:20px;margin-top:18px;">
      <p style="margin:0 0 8px;">Hi <b>${esc(name)}</b> 💖</p>
      <h2 style="color:#7a5ca8;margin:8px 0;">${esc(event.title)}</h2>
      <p style="margin:4px 0;">📍 ${esc(event.venue)}, ${esc(event.city)}</p>
      <p style="margin:4px 0;">🗓️ ${when}</p>
      <p style="margin:4px 0;">💺 Seats: <b>${booking.seats.join(", ")}</b></p>
      <p style="margin:4px 0;">💰 Total: <b>₹${booking.totalAmount}</b></p>
      <div style="margin-top:16px;text-align:center;background:#e8f8f0;border-radius:12px;padding:12px;">
        <span style="color:#5a8f77;font-size:13px;">Booking Code</span><br/>
        <span style="font-size:22px;letter-spacing:3px;font-weight:bold;color:#3f7a5f;">${booking.bookingCode}</span>
      </div>
    </div>
    <p style="text-align:center;color:#b08ac0;font-size:12px;margin-top:16px;">Show this code at the entry. Enjoy the show! ✨</p>
  </div>`;

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || `"${BRAND_NAME} 🎟️" <${process.env.EMAIL_USER}>`,
    to,
    subject: `🎉 You're in: ${event.title} (${booking.bookingCode})`,
    html,
  });
};

module.exports = sendBookingEmail;