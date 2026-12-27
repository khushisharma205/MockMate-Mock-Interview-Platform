function formatBookingTime(booking) {
  const dateValue = booking.scheduledAt || booking.preferredAt;
  if (!dateValue) return 'Not provided';

  const date = new Date(dateValue);
  return Number.isNaN(date.getTime()) ? 'Not provided' : date.toLocaleString();
}

export function getBookingWhatsAppLink(booking) {
  const configuredNumber = import.meta.env.VITE_WHATSAPP_NUMBER || '';
  const phoneNumber = configuredNumber.replace(/\D/g, '');

  if (phoneNumber.length < 8 || phoneNumber.length > 15) {
    return '';
  }

  const bookingId = booking.bookingId || booking._id || 'Not available';
  const message =
    `Hello, my name is ${booking.name}. ` +
    `My booking ID is ${bookingId}. ` +
    `My interview role is ${booking.preferredRole}. ` +
    `My preferred interview date and time is ${formatBookingTime(booking)}.`;

  return `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
}
