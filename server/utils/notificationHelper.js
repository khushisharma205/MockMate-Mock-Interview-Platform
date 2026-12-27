function createWhatsAppLink(phoneNumber, message) {
  if (!phoneNumber) {
    return null;
  }

  const phone = phoneNumber.replace(/\D/g, '');
  if (phone.length < 8 || phone.length > 15) {
    return null;
  }

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

function createBookingNotificationLink(booking) {
  let message =
    `MockMate booking update: ${booking.status}. ` +
    `Interviewer: ${booking.interviewer}. Preferred role: ${booking.preferredRole}.`;

  if (booking.scheduledAt) {
    message += ` Scheduled for ${booking.scheduledAt.toLocaleString()}.`;
  }

  return createWhatsAppLink(booking.whatsappNumber, message);
}

module.exports = { createBookingNotificationLink };
