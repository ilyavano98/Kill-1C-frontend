import React, { useState, useEffect, memo } from 'react';
import { NavLink } from 'react-router-dom';
import './Sidebar.css';

const Sidebar = ({ isOpen, onClose, navItems, onCreateClick }) => {
    const isMobile = window.innerWidth <= 768;
    const [expandedGroups, setExpandedGroups] = useState(() => {
        const groups = {};
        navItems.forEach(item => {
            if (item.group === true) {
                groups[item.label] = true;
            }
        });
        return groups;
    });

    // Какая группа открыта в подменю на ПК (активная)
    const [activeGroup, setActiveGroup] = useState(null);

    // Закрываем подменю при переходе на другую страницу
    useEffect(() => {
        setActiveGroup(null);
    }, [window.location.pathname]);

    const toggleGroup = (groupName) => {
        if (isMobile) {
            // На мобилках – вертикальное раскрытие
            setExpandedGroups(prev => ({
                ...prev,
                [groupName]: !prev[groupName],
            }));
        } else {
            // На ПК – открываем подменю справа
            setActiveGroup(prev => (prev === groupName ? null : groupName));
        }
    };

    // Собираем группы и одиночные пункты
    const groups = {};
    const standalone = [];

    navItems.forEach(item => {
        if (item.group === true) {
            groups[item.label] = {
                header: item,
                children: [],
            };
        } else if (item.group && typeof item.group === 'string') {
            if (!groups[item.group]) {
                groups[item.group] = { header: null, children: [] };
            }
            groups[item.group].children.push(item);
        } else {
            standalone.push(item);
        }
    });

    // Получаем активную группу для подменю
    const activeGroupData = activeGroup ? groups[activeGroup] : null;
    const activeChildren = activeGroupData?.children || [];

    return (
        <>
            {isOpen && <div className="sidebar-overlay" onClick={onClose}></div>}
            <div className="sidebar-wrapper">
                <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
                    <div className="sidebar-header">
                        <div className="logo">🧼</div>
                        <div className="brand-name">MiniCRM</div>
                        <button className="close-btn" onClick={onClose}>
                            <i className="bi bi-x-lg"></i>
                        </button>
                    </div>
                    <nav className="sidebar-nav">
                        {/* Одиночные пункты */}
                        {standalone.map((item) => (
                            <NavLink
                                key={item.id}
                                to={item.path}
                                end={item.path === '/'}
                                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                                onClick={() => { onClose(); setActiveGroup(null); }}
                            >
                                <i className={`bi ${item.icon}`}></i>
                                <span className="nav-label">{item.label}</span>
                            </NavLink>
                        ))}

                        {/* Группы (только для мобилок – вертикальное раскрытие) */}
                        {isMobile && Object.keys(groups).map((groupName) => {
                            const { header, children } = groups[groupName];
                            if (children.length === 0) return null;
                            const isExpanded = expandedGroups[groupName] !== false;
                            const groupIcon = header?.icon || 'bi-folder';
                            const groupLabel = header?.label || groupName;

                            return (
                                <div key={groupName} className="sidebar-group">
                                    <div
                                        className="sidebar-group-header"
                                        onClick={() => toggleGroup(groupName)}
                                    >
                                        <i className={`bi ${groupIcon}`}></i>
                                        <span className="nav-label">{groupLabel}</span>
                                        <i className={`bi ${isExpanded ? 'bi-chevron-down' : 'bi-chevron-right'} group-arrow`}></i>
                                    </div>
                                    <div className={`sidebar-group-items ${isExpanded ? 'expanded' : 'collapsed'}`}>
                                        {children.map((item) => (
                                            <NavLink
                                                key={item.id}
                                                to={item.path}
                                                end={item.path === '/'}
                                                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                                                onClick={() => { onClose(); setActiveGroup(null); }}
                                            >
                                                <i className={`bi ${item.icon}`}></i>
                                                <span className="nav-label">{item.label}</span>
                                            </NavLink>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}

                        {/* На ПК – заголовки групп (кликабельные) */}
                        {!isMobile && Object.keys(groups).map((groupName) => {
                            const { header, children } = groups[groupName];
                            if (children.length === 0) return null;
                            const groupIcon = header?.icon || 'bi-folder';
                            const groupLabel = header?.label || groupName;
                            const isActiveGroup = activeGroup === groupName;

                            return (
                                <div
                                    key={groupName}
                                    className={`nav-link ${isActiveGroup ? 'active' : ''}`}
                                    onClick={() => toggleGroup(groupName)}
                                    style={{ cursor: 'pointer' }}
                                >
                                    <i className={`bi ${groupIcon}`}></i>
                                    <span className="nav-label">{groupLabel}</span>
                                    <i className={`bi ${isActiveGroup ? 'bi-chevron-left' : 'bi-chevron-right'} group-arrow`}></i>
                                </div>
                            );
                        })}
                    </nav>
                    <button className="create-btn" onClick={onCreateClick}>
                        <i className="bi bi-plus-lg"></i>
                        <span className="btn-label">Создать</span>
                    </button>
                </aside>

                {/* Подменю для ПК – активная группа */}
                {!isMobile && activeGroup && activeChildren.length > 0 && (
                    <div className="sidebar-submenu">
                        <div className="sidebar-submenu-header">
                            <span>{activeGroup}</span>
                        </div>
                        <nav className="sidebar-submenu-nav">
                            {activeChildren.map((item) => (
                                <NavLink
                                    key={item.id}
                                    to={item.path}
                                    end={item.path === '/'}
                                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                                    onClick={() => { onClose(); setActiveGroup(null); }}
                                >
                                    <i className={`bi ${item.icon}`}></i>
                                    <span className="nav-label">{item.label}</span>
                                </NavLink>
                            ))}
                        </nav>
                    </div>
                )}
            </div>
        </>
    );
};

// Обёртываем в memo для оптимизации
export default memo(Sidebar);