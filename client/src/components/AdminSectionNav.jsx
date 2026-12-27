import React from 'react';
import { NavLink } from 'react-router';

const sections = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/questions', label: 'Questions' },
  { to: '/admin/bookings', label: 'Bookings' }
];

function AdminSectionNav() {
  return (
    <nav className="admin-section-nav" aria-label="Admin sections">
      {sections.map((section) => (
        <NavLink
          key={section.to}
          to={section.to}
          end={section.end}
          className={({ isActive }) => isActive ? 'admin-section-active' : ''}
        >
          {section.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default AdminSectionNav;
