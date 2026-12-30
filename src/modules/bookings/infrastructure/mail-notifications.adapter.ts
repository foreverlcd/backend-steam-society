import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailerService } from '../../auth/mailer.service.js';
import type {
  BookingNotification,
  NotificationsPort,
} from '../application/ports/notifications.port.js';

@Injectable()
export class MailNotificationsAdapter implements NotificationsPort {
  private readonly appUrl: string;

  constructor(
    private readonly mailer: MailerService,
    config: ConfigService,
  ) {
    this.appUrl = config.getOrThrow<string>('APP_URL').replace(/\/+$/, '');
  }

  /** The in-app call, plus the external link if the mentor shared one. */
  private callLines(notification: BookingNotification): string[] {
    const lines = [
      `Videollamada en Steam Society (se abre 15 minutos antes): ${this.appUrl}${notification.callPath ?? `/call/${notification.bookingId}`}`,
    ];
    if (notification.meetingUrl) {
      lines.push(
        `Enlace alternativo de la mentora: ${notification.meetingUrl}`,
      );
    }
    return lines;
  }

  async withdraw(dedupeKeys: string[]): Promise<void> {
    await this.mailer.withdraw(dedupeKeys);
  }

  async send(notification: BookingNotification): Promise<void> {
    const when = formatInstant(notification.startsAt, notification.timezone);

    switch (notification.type) {
      case 'requested':
        await this.mailer.send({
          kind: 'booking.requested',
          to: notification.recipientEmail,
          subject: 'Nueva solicitud de mentoría en Steam Society',
          text: [
            `Hola ${notification.recipientName}:`,
            `${notification.counterpartName} solicitó una mentoría "${notification.offeringTitle}" para el ${when}.`,
            `Responde antes del ${formatInstant(notification.expiresAt, notification.timezone)}.`,
            'Entra a Steam Society para aceptar o rechazar la solicitud.',
          ].join('\n\n'),
        });
        return;

      case 'accepted':
        await this.mailer.send({
          kind: 'booking.accepted',
          to: notification.recipientEmail,
          subject: 'Tu mentoría fue aceptada en Steam Society',
          text: [
            `Hola ${notification.recipientName}:`,
            `${notification.counterpartName} aceptó tu solicitud de mentoría "${notification.offeringTitle}" para el ${when}.`,
            ...this.callLines(notification),
          ].join('\n\n'),
        });
        return;

      case 'group_joined':
        await this.mailer.send({
          kind: 'booking.group_joined',
          to: notification.recipientEmail,
          subject: 'Tienes un lugar en una reunión de Steam Society',
          text: [
            `Hola ${notification.recipientName}:`,
            `Ya tienes tu lugar en la reunión "${notification.offeringTitle}" con ${notification.counterpartName}, el ${when}.`,
            ...this.callLines(notification),
            'Si no puedes asistir, cancela desde Steam Society para dejar tu lugar a otra persona.',
          ].join('\n\n'),
        });
        return;

      case 'declined':
        await this.mailer.send({
          kind: 'booking.declined',
          to: notification.recipientEmail,
          subject: 'Tu solicitud de mentoría fue rechazada',
          text: [
            `Hola ${notification.recipientName}:`,
            `${notification.counterpartName} no pudo aceptar tu solicitud de mentoría "${notification.offeringTitle}" para el ${when}.`,
            notification.reason
              ? `Motivo: ${notification.reason}`
              : 'Puedes buscar otro horario disponible.',
          ].join('\n\n'),
        });
        return;

      case 'cancelled':
        await this.mailer.send({
          kind: 'booking.cancelled',
          to: notification.recipientEmail,
          subject: 'Una reserva fue cancelada en Steam Society',
          text: [
            `Hola ${notification.recipientName}:`,
            `${notification.counterpartName} canceló la mentoría "${notification.offeringTitle}" del ${when}.`,
            notification.reason
              ? `Motivo: ${notification.reason}`
              : 'Entra a Steam Society para ver tus próximas sesiones.',
          ].join('\n\n'),
        });
        return;

      case 'expired':
        await this.mailer.send({
          kind: 'booking.expired',
          to: notification.recipientEmail,
          subject: 'Tu solicitud de mentoría venció',
          text: [
            `Hola ${notification.recipientName}:`,
            `La solicitud de mentoría "${notification.offeringTitle}" para el ${when} venció sin respuesta.`,
            'Puedes solicitar otro horario disponible.',
          ].join('\n\n'),
        });
        return;

      case 'reminder':
        await this.mailer.send({
          kind: 'booking.reminder',
          to: notification.recipientEmail,
          subject: 'Mañana tienes una mentoría en Steam Society',
          text: [
            `Hola ${notification.recipientName}:`,
            `Te recordamos tu mentoría "${notification.offeringTitle}" con ${notification.counterpartName} el ${when}.`,
            ...this.callLines(notification),
            'Si no puedes asistir, cancela desde Steam Society para avisar a la otra persona.',
          ].join('\n\n'),
          // Pointless once the session has started.
          expiresAt: notification.startsAt,
          dedupeKey: notification.dedupeKey,
        });
        return;
    }
  }
}

function formatInstant(instant: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('es-PE', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: timezone,
    }).format(instant);
  } catch {
    return new Intl.DateTimeFormat('es-PE', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(instant);
  }
}
