
/*
============================================================
SAATHI PRIYA — HEALTH ROUTES
============================================================

उद्देश्य:
Is module ka kaam Saathi Priya server ki health check API
provide karna hai.

API:
GET /health

यह API batati hai ki server request ka jawab de raha hai ya nahi.

ध्यान दें:
Is response ka matlab AI model, database ya memory ready
hone ki confirmation nahi hai.
============================================================
*/

// Express load karna
const express = require('express');

// Alag router banana
const router = express.Router();


// ----------------------------------------------------------
// Health Check API
// ----------------------------------------------------------

router.get('/health', (req, res) => {

  // Server ki basic availability ka jawab
  res.status(200).json({

    success: true,

    service: 'Saathi Priya Independent Brain',

    status: 'running',

    message: 'Saathi Priya ka basic server chal raha hai.'

  });

});


// Router ko main server ke liye export karna
module.exports = router;
