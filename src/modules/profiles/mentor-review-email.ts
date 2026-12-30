import type { EmailToQueue } from '../../shared/mail/email-outbox.service.js';

/** Tells a mentor the result of the review and the one thing to do next. */
export function mentorReviewEmail(input: {
  decision: 'approve' | 'reject';
  to: string;
  firstName: string | null;
  reason?: string | null;
  appUrl: string;
}): EmailToQueue {
  const greeting = input.firstName ? `Hola ${input.firstName}:` : 'Hola:';

  if (input.decision === 'approve') {
    return {
      kind: 'mentor.approved',
      to: input.to,
      subject: 'Tu perfil fue aprobado: elige tus horarios',
      text: [
        greeting,
        '¡Buenas noticias! Aprobamos tu perfil de mentora en Steam Society.',
        `Falta un solo paso: elegir qué días y a qué hora puedes conversar. Hazlo aquí: ${input.appUrl}/onboarding/schedule`,
        'Cuando alguien te pida una sesión, te avisaremos por correo y tú decides si la aceptas.',
      ].join('\n\n'),
    };
  }

  return {
    kind: 'mentor.changes_requested',
    to: input.to,
    subject: 'Tu perfil de mentora necesita un cambio',
    text: [
      greeting,
      'Revisamos tu perfil de mentora en Steam Society y todavía no podemos aprobarlo.',
      ...(input.reason ? [`Esto es lo que te pedimos: ${input.reason}`] : []),
      `Haz el cambio y vuelve a enviarlo aquí: ${input.appUrl}/dashboard`,
      'Tus respuestas siguen guardadas.',
    ].join('\n\n'),
  };
}
