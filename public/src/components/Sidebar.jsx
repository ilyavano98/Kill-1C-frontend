import React from 'react';
import { NavLink } from 'react-router-dom';
import './Sidebar.css';

const Sidebar = ({ isOpen, onClose, navItems, onCreateClick }) => {
    return (
        <>
            {isOpen && <div className="sidebar-overlay" onClick={onClose}></div>}
            <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
                <div className="sidebar-header">
                    <div className="logo">🧼</div>
                    <div className="brand-name">Wash CRM</div>
                    <button className="close-btn" onClick={onClose}>
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>
                <nav className="sidebar-nav">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.id}
                            to={item.path}
                            end // точное совпадение пути
                            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                            onClick={onClose}
                        >
                            <i className={`bi ${item.icon}`}></i>
                            <span className="nav-label">{item.label}</span>
                        </NavLink>
                    ))}
                </nav>
                <button className="create-btn" onClick={onCreateClick}>
                    <i className="bi bi-plus-lg"></i>
                    <span className="btn-label">Создать</span>
                </button>
            </aside>
        </>
    );
};

export default Sidebar;