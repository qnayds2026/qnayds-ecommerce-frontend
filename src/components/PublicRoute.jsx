// File: src/components/PublicRoute.jsx
// Redirects already-authenticated users away from public-only pages (login, register)
import { Navigate, Outlet } from 'react-router-dom'

const dashboardByRole = {
  CUSTOMER: '/',
  SELLER: '/seller',
  ADMIN: '/admin',
}

function getStoredUser() {
  try {
    return JSON.parse(sessionStorage.getItem('user'))
  } catch {
    return null
  }
}

function PublicRoute() {
  const token = sessionStorage.getItem('accessToken')
  const user = getStoredUser()

  // Already logged in -> send to their dashboard
  if (token && user) {
    return <Navigate to={dashboardByRole[user.role] || '/'} replace />
  }

  return <Outlet />
}

export default PublicRoute
