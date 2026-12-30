export const ONBOARDING_VERSION = 1;

export const COUNTRY_CODES = ['PE', 'CO', 'MX', 'BR'] as const;
export const COUNTRY_OPTIONS = [
  { value: 'PE', label: 'Perú' },
  { value: 'CO', label: 'Colombia' },
  { value: 'MX', label: 'México' },
  { value: 'BR', label: 'Brasil' },
] as const;

export const PROFESSIONAL_ROLES = [
  'professional',
  'researcher',
  'founder_executive',
] as const;
export const PROFESSIONAL_ROLE_OPTIONS = [
  { value: 'professional', label: 'Profesional' },
  { value: 'researcher', label: 'Investigadora' },
  { value: 'founder_executive', label: 'Fundadora o directiva' },
] as const;

export const EXPERIENCE_RANGES = ['3-5', '6-9', '10+'] as const;
export const EXPERIENCE_RANGE_OPTIONS = [
  { value: '3-5', label: '3–5 años' },
  { value: '6-9', label: '6–9 años' },
  { value: '10+', label: '10 años a más' },
] as const;

export const SUPPORT_TYPES = [
  'study_plan',
  'innovation',
  'research_thesis',
  'portfolio',
  'interviews',
  'scholarships',
  'networking',
  'leadership',
] as const;
export const SUPPORT_TYPE_OPTIONS = [
  { value: 'study_plan', label: 'Saber qué estudiar y por dónde empezar' },
  { value: 'innovation', label: 'Crear o inventar algo' },
  { value: 'research_thesis', label: 'Investigación o tesis' },
  { value: 'portfolio', label: 'Un proyecto o tarea' },
  { value: 'interviews', label: 'Entrevistas de trabajo' },
  { value: 'scholarships', label: 'Becas y estudiar fuera' },
  { value: 'networking', label: 'Conocer gente y encontrar trabajo' },
  { value: 'leadership', label: 'Confianza y liderazgo' },
] as const;

export const INDUSTRIES = [
  'tech_saas',
  'education',
  'health',
  'fintech',
  'energy',
  'manufacturing',
  'research',
  'government_ngo',
  'startups',
  'other',
] as const;
export const INDUSTRY_OPTIONS = [
  { value: 'tech_saas', label: 'Tecnología' },
  { value: 'education', label: 'Educación' },
  { value: 'health', label: 'Salud' },
  { value: 'fintech', label: 'Finanzas y tecnología' },
  { value: 'energy', label: 'Energía' },
  { value: 'manufacturing', label: 'Fábricas e industria' },
  { value: 'research', label: 'Investigación' },
  { value: 'government_ngo', label: 'Estado u ONG' },
  { value: 'startups', label: 'Emprendimientos' },
  { value: 'other', label: 'Otro' },
] as const;

export const MENTORING_LEVELS = [
  'beginner',
  'intermediate',
  'advanced',
] as const;
export const MENTORING_LEVEL_OPTIONS = [
  { value: 'beginner', label: 'Recién empiezan' },
  { value: 'intermediate', label: 'Ya saben lo básico' },
  { value: 'advanced', label: 'Ya tienen experiencia' },
] as const;

export const MENTEE_STAGES = [
  'school',
  'preuniversity',
  'university',
  'early_career',
] as const;
export const MENTEE_STAGE_OPTIONS = [
  { value: 'school', label: 'En el colegio' },
  { value: 'preuniversity', label: 'Preparándome para la universidad' },
  { value: 'university', label: 'En la universidad o instituto' },
  { value: 'early_career', label: 'Empezando a trabajar' },
] as const;

/** Same stages, worded for mentors choosing who to guide. */
const MENTOR_STAGE_OPTIONS = [
  { value: 'school', label: 'Escolares' },
  { value: 'preuniversity', label: 'Preparándose para la universidad' },
  { value: 'university', label: 'Universitarias o de instituto' },
  { value: 'early_career', label: 'Empezando a trabajar' },
] as const satisfies readonly {
  value: (typeof MENTEE_STAGES)[number];
  label: string;
}[];

export const AVAILABILITY_PREFERENCES = [
  'mornings',
  'afternoons',
  'evenings',
  'weekends',
] as const;
export const AVAILABILITY_PREFERENCE_OPTIONS = [
  { value: 'mornings', label: 'En la mañana' },
  { value: 'afternoons', label: 'En la tarde' },
  { value: 'evenings', label: 'En la noche, desde las 6' },
  { value: 'weekends', label: 'Los fines de semana' },
] as const;

export const MAIN_GOALS = [
  'decide_career',
  'transition_to_stem',
  'learning_path',
  'studies_scholarships_internships',
  'career_clarity',
] as const;
export const MAIN_GOAL_OPTIONS = [
  { value: 'decide_career', label: 'Decidir qué estudiar' },
  { value: 'transition_to_stem', label: 'Cambiarme a ciencia o tecnología' },
  { value: 'learning_path', label: 'Aprender algo nuevo, paso a paso' },
  {
    value: 'studies_scholarships_internships',
    label: 'Prepararme para estudios, becas o prácticas',
  },
  { value: 'career_clarity', label: 'Aclarar qué hacer en mi trabajo' },
] as const;

export const CURRENT_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export const CURRENT_LEVEL_OPTIONS = [
  { value: 'beginner', label: 'Estoy empezando o explorando' },
  { value: 'intermediate', label: 'Ya sé lo básico' },
  { value: 'advanced', label: 'Ya tengo experiencia práctica' },
] as const;

export type OnboardingRole = 'mentor' | 'mentee';

export interface OnboardingOption {
  value: string;
  label: string;
}

export interface OnboardingQuestion {
  code: string;
  label: string;
  type:
    | 'number'
    | 'text'
    | 'url'
    | 'single_select'
    | 'multi_select'
    | 'area_single'
    | 'area_multi'
    | 'language_single';
  required: boolean;
  maxSelections?: number;
  options?: readonly OnboardingOption[];
  help?: string;
}

export interface OnboardingStep {
  code: string;
  title: string;
  questions: OnboardingQuestion[];
}

export interface OnboardingConfig {
  version: number;
  role: OnboardingRole;
  steps: OnboardingStep[];
}

const mentorSteps: OnboardingStep[] = [
  {
    code: 'basic',
    title: 'Información básica',
    questions: [
      {
        code: 'city',
        label: 'Ciudad',
        type: 'text',
        required: true,
      },
      {
        code: 'country',
        label: 'País',
        type: 'single_select',
        required: true,
        options: COUNTRY_OPTIONS,
      },
      {
        code: 'professionalRole',
        label: 'Rol principal',
        type: 'single_select',
        required: true,
        options: PROFESSIONAL_ROLE_OPTIONS,
      },
      {
        code: 'experienceRange',
        label: 'Años de experiencia',
        type: 'single_select',
        required: true,
        options: EXPERIENCE_RANGE_OPTIONS,
      },
      {
        code: 'linkedinUrl',
        label: 'Perfil LinkedIn',
        type: 'url',
        required: false,
      },
    ],
  },
  {
    code: 'stem',
    title: 'Experiencia STEM',
    questions: [
      {
        code: 'primaryAreaId',
        label: 'Área STEM principal',
        type: 'area_single',
        required: true,
      },
      {
        code: 'areaIds',
        label: 'Sub-áreas que dominas',
        type: 'area_multi',
        required: true,
        maxSelections: 5,
        help: 'Elige hasta 5 sub-áreas de tu área principal.',
      },
      {
        code: 'supportTypes',
        label: 'Tipo de problemas que ayudas a resolver',
        type: 'multi_select',
        required: true,
        maxSelections: 5,
        options: SUPPORT_TYPE_OPTIONS,
      },
      {
        code: 'industries',
        label: 'Industrias o sectores con experiencia',
        type: 'multi_select',
        required: false,
        maxSelections: 3,
        options: INDUSTRY_OPTIONS,
      },
    ],
  },
  {
    code: 'mentoring',
    title: 'Nivel de mentoría',
    questions: [
      {
        code: 'mentoringLevels',
        label: 'Niveles que te gustaría mentorear',
        type: 'multi_select',
        required: true,
        options: MENTORING_LEVEL_OPTIONS,
      },
      {
        code: 'menteeStages',
        label: 'Etapas que aceptas',
        type: 'multi_select',
        required: true,
        options: MENTOR_STAGE_OPTIONS,
      },
    ],
  },
  {
    code: 'preferences',
    title: 'Disponibilidad y preferencias',
    questions: [
      {
        code: 'languageCodes',
        label: 'Idioma preferido',
        type: 'language_single',
        required: true,
      },
      {
        code: 'availabilityPreferences',
        label: 'Momentos más fáciles para dar mentoría',
        type: 'multi_select',
        required: true,
        maxSelections: 2,
        options: AVAILABILITY_PREFERENCE_OPTIONS,
      },
    ],
  },
];

const menteeSteps: OnboardingStep[] = [
  {
    code: 'about',
    title: 'Cuéntanos sobre ti',
    questions: [
      {
        code: 'city',
        label: 'Ciudad',
        type: 'text',
        required: true,
      },
      {
        code: 'country',
        label: 'País',
        type: 'single_select',
        required: true,
        options: COUNTRY_OPTIONS,
      },
      {
        code: 'stage',
        label: '¿En qué etapa estás?',
        type: 'single_select',
        required: true,
        options: MENTEE_STAGE_OPTIONS,
      },
    ],
  },
  {
    code: 'goals',
    title: 'Tus objetivos STEM',
    questions: [
      // Optional: many mentees come precisely to find out their area.
      {
        code: 'primaryAreaId',
        label: 'Área de interés STEM',
        type: 'area_single',
        required: false,
      },
      {
        code: 'areaIds',
        label: 'Temas que te llaman más la atención',
        type: 'area_multi',
        required: false,
        maxSelections: 3,
        help: 'Elige hasta 3 temas de tu área principal.',
      },
      {
        code: 'mainGoal',
        label: 'Objetivo principal en este momento',
        type: 'single_select',
        required: true,
        options: MAIN_GOAL_OPTIONS,
      },
      {
        code: 'supportTypes',
        label: 'Tipo de apoyo que necesitas',
        type: 'multi_select',
        required: true,
        maxSelections: 3,
        options: SUPPORT_TYPE_OPTIONS,
      },
      {
        code: 'industries',
        label: 'Industrias o sectores de interés',
        type: 'multi_select',
        required: false,
        maxSelections: 3,
        options: INDUSTRY_OPTIONS,
      },
    ],
  },
  {
    code: 'level',
    title: 'Tu nivel actual',
    questions: [
      {
        code: 'currentLevel',
        label: '¿Cuál es tu nivel en el área de interés?',
        type: 'single_select',
        required: true,
        options: CURRENT_LEVEL_OPTIONS,
      },
    ],
  },
  {
    code: 'preferences',
    title: 'Preferencias de mentora',
    questions: [
      {
        code: 'languageCodes',
        label: 'Idioma preferido',
        type: 'language_single',
        required: true,
      },
      {
        code: 'availabilityPreferences',
        label: 'Momentos más fáciles para tener mentoría',
        type: 'multi_select',
        required: true,
        maxSelections: 2,
        options: AVAILABILITY_PREFERENCE_OPTIONS,
      },
    ],
  },
];

export function getOnboardingConfig(role: OnboardingRole): OnboardingConfig {
  return {
    version: ONBOARDING_VERSION,
    role,
    steps: role === 'mentor' ? mentorSteps : menteeSteps,
  };
}

export function getOnboardingQuestionCodes(role: OnboardingRole): string[] {
  return getOnboardingConfig(role).steps.flatMap((step) =>
    step.questions.map((question) => question.code),
  );
}
