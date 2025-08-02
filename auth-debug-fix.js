// Auth Debug and Fix Script
// Add this to browser console on localhost:3002

console.log("🔍 DEBUG: Current Auth State");
console.log("Token:", localStorage.getItem('auramail_token'));
console.log("User:", localStorage.getItem('auramail_user'));

// Clear auth state function
function clearAuth() {
    localStorage.removeItem('auramail_token');
    localStorage.removeItem('auramail_user');
    console.log("✅ Cleared auth state - refresh page");
    location.reload();
}

// Quick login function for alladin
function loginAlladin() {
    clearAuth();
    // Page will reload, then login as alladin@aurafarming.co / password123
}

console.log("🔧 Available functions:");
console.log("- clearAuth() - Clear login state");
console.log("- loginAlladin() - Reset and login as alladin");
