import User from '../models/User.model.js';
import RefreshToken from '../models/RefreshToken.model.js';
import { ROLES } from '../constants/index.js';
import { assertCanManageUserAccount } from '../middleware/rbac.middleware.js';
import { AppError } from '../utils/AppError.js';

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildSearchFilter = ({ role, accountStatus, q }) => {
  const filter = {};
  if (role) filter.role = role;
  if (accountStatus) filter.accountStatus = accountStatus;

  if (q && String(q).trim()) {
    const regex = new RegExp(escapeRegex(String(q).trim()), 'i');
    filter.$or = [
      { fullName: regex },
      { email: regex },
      { employeeId: regex },
      { designation: regex },
    ];
  }

  return filter;
};

const generateNextEmployeeId = async () => {
  const existing = await User.find({ employeeId: /^NUA-\d+$/ })
    .select('employeeId')
    .lean();

  let maxNum = 0;
  for (const row of existing) {
    const parsed = Number.parseInt(row.employeeId.replace('NUA-', ''), 10);
    if (Number.isFinite(parsed) && parsed > maxNum) {
      maxNum = parsed;
    }
  }

  return `NUA-${String(maxNum + 1).padStart(3, '0')}`;
};

export const listDirectoryUsers = async ({ q, role } = {}) => {
  const filter = buildSearchFilter({
    role,
    accountStatus: 'Active',
    q,
  });

  const users = await User.find(filter)
    .select('employeeId fullName designation role accountStatus profileImage')
    .sort({ employeeId: 1 })
    .lean();

  return users.map((u) => ({
    id: u._id.toString(),
    employeeId: u.employeeId,
    fullName: u.fullName,
    name: u.fullName,
    designation: u.designation,
    role: u.role,
    accountStatus: u.accountStatus,
    profileImage: u.profileImage || '',
  }));
};

export const listManagedUsers = async ({
  role,
  accountStatus,
  q,
  page = 1,
  limit = 25,
} = {}) => {
  const filter = buildSearchFilter({ role, accountStatus, q });
  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1, employeeId: 1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    users: users.map((u) => u.toSafeObject()),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

export const getUserById = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('Team member not found', 404);
  }
  return user.toSafeObject();
};

export const createManagedUser = async (actor, payload) => {
  assertCanManageUserAccount(actor, { nextRole: payload.role });

  const normalizedEmail = String(payload.email || '').trim().toLowerCase();
  const employeeId = payload.employeeId
    ? String(payload.employeeId).trim().toUpperCase()
    : await generateNextEmployeeId();

  const existingUser = await User.findOne({
    $or: [{ email: normalizedEmail }, { employeeId }],
  });

  if (existingUser) {
    if (existingUser.email === normalizedEmail) {
      throw new AppError('A user account with this corporate email already exists', 409);
    }
    throw new AppError(`Employee ID ${employeeId} is already assigned`, 409);
  }

  const created = await User.create({
    employeeId,
    fullName: String(payload.fullName || '').trim(),
    email: normalizedEmail,
    password: payload.password,
    designation: String(payload.designation || '').trim(),
    phone: String(payload.phone || '').trim(),
    role: payload.role,
    accountStatus: 'Active',
  });

  return created.toSafeObject();
};

export const updateManagedUser = async (actor, targetUserId, updates) => {
  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new AppError('Team member not found', 404);
  }

  assertCanManageUserAccount(actor, {
    targetUser,
    nextRole: updates.role,
  });

  if (updates.employeeId !== undefined) {
    const nextEmpId = String(updates.employeeId).trim().toUpperCase();
    const conflict = await User.findOne({
      employeeId: nextEmpId,
      _id: { $ne: targetUser._id },
    });
    if (conflict) {
      throw new AppError(`Employee ID ${nextEmpId} is already assigned`, 409);
    }
    targetUser.employeeId = nextEmpId;
  }

  if (updates.fullName !== undefined) targetUser.fullName = String(updates.fullName).trim();
  if (updates.designation !== undefined) targetUser.designation = String(updates.designation).trim();
  if (updates.phone !== undefined) targetUser.phone = String(updates.phone).trim();
  if (updates.role !== undefined) targetUser.role = updates.role;

  await targetUser.save();
  return targetUser.toSafeObject();
};

export const updateUserAccountStatus = async (actor, targetUserId, accountStatus) => {
  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new AppError('Team member not found', 404);
  }

  assertCanManageUserAccount(actor, {
    targetUser,
    nextStatus: accountStatus,
  });

  if (
    targetUser.role === ROLES.SUPER_ADMIN &&
    accountStatus === 'Inactive'
  ) {
    const activeSuperAdmins = await User.countDocuments({
      role: ROLES.SUPER_ADMIN,
      accountStatus: 'Active',
      _id: { $ne: targetUser._id },
    });
    if (activeSuperAdmins === 0) {
      throw new AppError('At least one active Super Admin account must remain enabled', 400);
    }
  }

  targetUser.accountStatus = accountStatus;
  await targetUser.save();

  if (accountStatus === 'Inactive') {
    await RefreshToken.updateMany(
      { user: targetUser._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }

  return targetUser.toSafeObject();
};
