import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';

function ProtectedRoute({ currentUser, children }) {
  const location = useLocation();

  if (!currentUser) {
    // Remember the page, so that a shared capsule link still works after sign-in.
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }

  return children;
}

export default ProtectedRoute;
