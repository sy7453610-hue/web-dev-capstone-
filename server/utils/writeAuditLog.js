// Purpose: Save one audit entry after an administrator action succeeds.
const AuditLog = require("../models/AuditLog");

const writeAuditLog = ({ admin, action, targetType, targetId, details = {} }) =>
  AuditLog.create({ admin, action, targetType, targetId, details });

module.exports = writeAuditLog;
