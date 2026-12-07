import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { ROLES } from '../constants/index.js';
import User from '../models/User.model.js';

export const SEED_USER_PROFILES = [
  {
    employeeId: 'NUA-001',
    fullName: 'Anant',
    email: 'anant@nuadesigns.local',
    designation: 'Principal Architect',
    role: ROLES.SUPER_ADMIN,
    phone: '+91-9000000001',
  },
  {
    employeeId: 'NUA-002',
    fullName: 'Bikash',
    email: 'bikash@nuadesigns.local',
    designation: 'Lead Project Coordinator',
    role: ROLES.ADMIN,
    phone: '+91-9000000002',
  },
  {
    employeeId: 'NUA-003',
    fullName: 'Shiba',
    email: 'shiba@nuadesigns.local',
    designation: 'Senior Structural & MEP Coordinator',
    role: ROLES.ADMIN,
    phone: '+91-9000000003',
  },
  {
    employeeId: 'NUA-004',
    fullName: 'Avijit',
    email: 'avijit@nuadesigns.local',
    designation: 'Architectural Designer',
    role: ROLES.EMPLOYEE,
    phone: '+91-9000000004',
  },
  {
    employeeId: 'NUA-005',
    fullName: 'Himanshu',
    email: 'himanshu@nuadesigns.local',
    designation: 'MEP & HVAC Engineer',
    role: ROLES.EMPLOYEE,
    phone: '+91-9000000005',
  },
  {
    employeeId: 'NUA-006',
    fullName: 'Biswanath',
    email: 'biswanath@nuadesigns.local',
    designation: 'Working Drawing Specialist',
    role: ROLES.EMPLOYEE,
    phone: '+91-9000000006',
  },
  {
    employeeId: 'NUA-007',
    fullName: 'Payoswini',
    email: 'payoswini@nuadesigns.local',
    designation: 'Interior & Concept Architect',
    role: ROLES.EMPLOYEE,
    phone: '+91-9000000007',
  },
  {
    employeeId: 'NUA-008',
    fullName: 'Bidyutprava',
    email: 'bidyutprava@nuadesigns.local',
    designation: '3D Visualization & Theme Lead',
    role: ROLES.EMPLOYEE,
    phone: '+91-9000000008',
  },
  {
    employeeId: 'NUA-009',
    fullName: 'Sujata',
    email: 'sujata@nuadesigns.local',
    designation: 'Architectural Draftsperson',
    role: ROLES.EMPLOYEE,
    phone: '+91-9000000009',
  },
];

export const seedUsers = async ({ initialPassword } = {}) => {
  const passwordFromEnv = process.env.SEED_INITIAL_PASSWORD || initialPassword;

  if (env.nodeEnv === 'production' && !passwordFromEnv) {
    throw new Error('SEED_INITIAL_PASSWORD environment variable is required in production.');
  }

  const resolvedPassword =
    passwordFromEnv || `NuaDev#${crypto.randomBytes(6).toString('hex')}1`;
  const generatedEphemeral = !passwordFromEnv;

  let created = 0;
  let existing = 0;

  for (const profile of SEED_USER_PROFILES) {
    const found = await User.findOne({
      $or: [{ email: profile.email }, { employeeId: profile.employeeId }],
    });

    if (found) {
      existing += 1;
      continue;
    }

    await User.create({
      ...profile,
      password: resolvedPassword,
      accountStatus: 'Active',
    });
    created += 1;
  }

  return {
    created,
    existing,
    totalProfiles: SEED_USER_PROFILES.length,
    ephemeralPassword: generatedEphemeral ? resolvedPassword : null,
  };
};

const isDirectExecution = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectExecution) {
  (async () => {
    try {
      await connectDB();
      const summary = await seedUsers();
      console.log(
        `[NUA-PM] User seed complete: ${summary.created} created, ${summary.existing} already existed.`
      );
      if (summary.ephemeralPassword && summary.created > 0 && env.nodeEnv !== 'production') {
        console.log(
          `[NUA-PM DEV] Generated initial dev seed password (non-production only): ${summary.ephemeralPassword}`
        );
      }
      await disconnectDB();
      process.exit(0);
    } catch (error) {
      console.error('[NUA-PM] User seed failed:', error.message);
      await disconnectDB();
      process.exit(1);
    }
  })();
}
