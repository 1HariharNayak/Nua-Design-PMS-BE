import * as userService from '../services/user.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getDirectory = asyncHandler(async (req, res) => {
  const { q, role } = req.query;
  const users = await userService.listDirectoryUsers({ q, role });
  return sendSuccess(res, {
    message: 'Studio directory retrieved',
    data: { users },
  });
});

export const listUsers = asyncHandler(async (req, res) => {
  const { role, accountStatus, q, page, limit } = req.query;
  const result = await userService.listManagedUsers({
    role,
    accountStatus,
    q,
    page: page ? Number(page) : 1,
    limit: limit ? Number(limit) : 25,
  });
  return sendSuccess(res, {
    message: 'Team accounts retrieved',
    data: result,
  });
});

export const getUser = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.params.id);
  return sendSuccess(res, {
    message: 'User profile retrieved',
    data: { user },
  });
});

export const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createManagedUser(req.user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: `${user.role === 'ADMIN' ? 'Admin' : 'Employee'} account created successfully`,
    data: { user },
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateManagedUser(req.user, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'User account updated successfully',
    data: { user },
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await userService.updateUserAccountStatus(
    req.user,
    req.params.id,
    req.body.accountStatus
  );
  return sendSuccess(res, {
    message: `Account status set to ${user.accountStatus}`,
    data: { user },
  });
});
