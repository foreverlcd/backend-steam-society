import { describe, expect, it } from 'vitest';
import { mentorReviewEmail } from './mentor-review-email.js';

const base = {
  to: 'carmen@example.com',
  firstName: 'Carmen',
  appUrl: 'https://app.example.com',
};

describe('mentorReviewEmail', () => {
  it('sends an approved mentor straight to her schedule', () => {
    const email = mentorReviewEmail({ ...base, decision: 'approve' });

    expect(email).toMatchObject({ kind: 'mentor.approved', to: base.to });
    expect(email.text).toContain('Hola Carmen:');
    expect(email.text).toContain('https://app.example.com/onboarding/schedule');
  });

  it('explains what to change, and works without a name', () => {
    const email = mentorReviewEmail({
      ...base,
      firstName: null,
      decision: 'reject',
      reason: 'Cuéntanos más de tu experiencia.',
    });

    expect(email.kind).toBe('mentor.changes_requested');
    expect(email.text).toMatch(/^Hola:/);
    expect(email.text).toContain('Cuéntanos más de tu experiencia.');
    expect(email.text).toContain('https://app.example.com/dashboard');
  });
});
