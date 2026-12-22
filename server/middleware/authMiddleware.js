const jwt = require('jsonwebtoken');
const { findAccountById } = require('../utils/accounts');

// protect: only lets the request continue if it carries a valid login token.
// The frontend sends the token in the header:  Authorization: Bearer <token>
async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Please log in to continue.' });
    }

    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // The account may be a user/admin (users collection) or a doctor (doctors collection)
    const user = await findAccountById(decoded.id);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Your account no longer exists. Please register again.' });
    }
    if (!user.isActive) {
      return res
        .status(403)
        .json({ success: false, message: 'Your account has been deactivated. Please contact the administrator.' });
    }

    req.user = user; // controllers can now use req.user
    next();
  } catch (error) {
    // jwt.verify throws when the token is fake or expired
    return res.status(401).json({ success: false, message: 'Your session has expired. Please log in again.' });
  }
}

// authorize('admin') or authorize('doctor', 'admin') - checks the logged-in user's role
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'You do not have permission to perform this action.' });
    }
    next();
  };
}

module.exports = { protect, authorize };
