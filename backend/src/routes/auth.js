const router = require('express').Router();
const {
  firebaseLogin,
  loginWithPassword,
  createAgent,
  resendInvite,
  verifyInviteEmail,
  acceptInvite,
  me,
} = require('../controllers/authController');
const { authenticate, authorize } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');

router.post('/firebase-login', asyncHandler(firebaseLogin));
router.post('/login', asyncHandler(loginWithPassword));
router.post('/invite/verify', asyncHandler(verifyInviteEmail));
router.post('/invite/accept', asyncHandler(acceptInvite));
router.get('/me', authenticate, asyncHandler(me));
router.post('/agents', authenticate, authorize('broker'), asyncHandler(createAgent));
router.post('/agents/:id/invite', authenticate, authorize('broker'), asyncHandler(resendInvite));

module.exports = router;
