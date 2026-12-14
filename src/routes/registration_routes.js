/*
SAATHI PRIYA - REGISTRATION API ROUTES

Security:
- Registration submission API key se protected hai.
- Pending requests aur details ke liye Malik session required hai.
- Approval/rejection ke liye active Malik session required hai.
- Successful approval/rejection security audit log mein record hoti hai.
*/

const express = require('express');
const router = express.Router();

const appRegistration = require('../modules/app_registration');

const malikSessionMiddleware =
  require('../security/malik_session_middleware');

const requireAppScope = require('../middleware/require_app_scope');
const { requireJsonObject, validateAllowedKeys } = require('../middleware/request_validation');

// Nayi app registration request submit karna.
router.post('/registration/requests', requireAppScope('registration:request'), requireJsonObject, validateAllowedKeys(['appId', 'appName', 'requestedPermissions']), (req, res, next) => {
  try {
    const registrationData = {
      appId: req.body && req.body.appId,
      appName: req.body && req.body.appName,
      requestedPermissions:
        req.body && req.body.requestedPermissions
    };

    const registrationRequest =
      appRegistration.createRegistrationRequest(registrationData);

    return res.status(201).json({
      success: true,
      message: 'App registration request successfully submit ho gayi.',
      registration: registrationRequest
    });
  } catch (error) {
    next(error);
  }
});

// Pending registration requests ki list.
router.get(
  '/registration/requests',
  malikSessionMiddleware,
  (req, res) => {
    res.set('Cache-Control', 'no-store');

    const allRequests = appRegistration.getRegistrationRequests();

    const pendingRequests = allRequests.filter(
      request => request.status === 'pending'
    );

    return res.status(200).json({
      success: true,
      totalPendingRequests: pendingRequests.length,
      requests: pendingRequests,
      message: 'Pending registration requests ki list mil gayi.'
    });
  }
);

// Ek registration request ki details.
router.get(
  '/registration/requests/:requestId',
  malikSessionMiddleware,
  (req, res) => {
    res.set('Cache-Control', 'no-store');

    const registrationRequest =
      appRegistration.getRegistrationRequestById(
        req.params.requestId
      );

    if (!registrationRequest) {
      return res.status(404).json({
        success: false,
        message: 'Registration request nahi mili.'
      });
    }

    return res.status(200).json({
      success: true,
      registration: registrationRequest,
      message: 'Registration request ki details mil gayi.'
    });
  }
);

// Malik ke through registration approve ya reject karna.
router.post(
  '/registration/requests/:requestId/review',
  malikSessionMiddleware,
  requireJsonObject,
  validateAllowedKeys(['decision']),
  (req, res, next) => {
    try {
      const decision = req.body && req.body.decision;
      const malikSessionToken =
        req.headers['x-malik-session'];

      if (decision !== 'approved' && decision !== 'rejected') {
        return res.status(400).json({
          success: false,
          message: 'Decision sirf approved ya rejected ho sakta hai.'
        });
      }

      const reviewedRequest =
        appRegistration.reviewRegistrationRequest(
          req.params.requestId,
          decision,
          malikSessionToken
        );

      res.set('Cache-Control', 'no-store');

      return res.status(200).json({
        success: true,
        message: decision === 'approved'
          ? 'App registration Malik ne approve kar di hai.'
          : 'App registration request reject kar di gayi hai.',
        registration: reviewedRequest
      });

    } catch (error) {
      // Already reviewed request ko expected HTTP 400 response do.
      if (
        error.message &&
        error.message.includes('pehle hi review ho chuki hai')
      ) {
        return res.status(400).json({
          success: false,
          message: error.message
        });
      }

      // Missing request ko HTTP 404 response do.
      if (
        error.message === 'Registration request nahi mili.'
      ) {
        return res.status(404).json({
          success: false,
          message: error.message
        });
      }

      next(error);
    }
  }
);

module.exports = router;
