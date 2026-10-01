import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { search } from '../api/api';
import Sidebar from './Sidebar/Sidebar';
import { useMediaQuery } from '../hooks/useMediaQuery';
import HamburgerIcon from '../components/icons/HamburgerIcon';
import SearchIcon from '../components/icons/SearchIcon';
import CloseIcon from '../components/icons/CloseIcon';
import { useConfig, useTerm } from "../hooks/useConfig";
import { DEFAULT_CONFIG } from "../features/config/configSlice";

// Терминология пунктов меню: id пункта → ключ terminology (подпись во множественном числе)
const NAV_TERMS = {
    '/clients': 'client',
    '/cars': 'customerObject',
    '/services': 'service',
    '/employees': 'employee',
    '/appointments': 'visit',
    '/carwashes': 'organization',
    '/washbays': 'resource',
};

// Включение модулей: id пункта/группы → ключ features (false — скрыть пункт из меню)
const NAV_FEATURES = {
    '/clients': 'crm', '/cars': 'crm', '/customer-objects': 'crm', '/object-types': 'crm', '/industry-templates': 'crm', '/services': 'crm', '/employees': 'crm',
    '/appointments': 'crm', '/carwashes': 'crm', '/washbays': 'crm',
    '/calendar': 'calendar',
    '/schedule': 'schedule',
    '/shifts': 'shifts',
    'group-warehouse': 'inventory',
    '/receipts': 'inventory', '/disposals': 'inventory', '/transfers': 'inventory',
    '/inventory': 'inventory', '/warehouse-items': 'inventory', '/warehouses': 'inventory',
    '/lots': 'inventory', '/units': 'inventory', '/unit-types': 'inventory',
    '/disposal-reasons': 'inventory',
    '/pricing': 'pricing',
    '/counterparties': 'counterparties',
    'group-purchasing': 'purchasing',
    '/purchasing/suppliers': 'purchasing', '/purchasing/supplier-items': 'purchasing',
    '/purchasing/prices': 'purchasing', '/purchasing/replenishment-policies': 'purchasing',
    '/purchasing/planning': 'purchasing', '/purchasing/requisitions': 'purchasing',
    '/purchasing/orders': 'purchasing', '/purchasing/receipts': 'purchasing',
    '/purchasing/discrepancies': 'purchasing',
};

// Дефолтные подписи пунктов — чтобы отличать пользовательское переименование
// (если пользователь переименовал пункт в редакторе меню, его подпись важнее терминологии)
const DEFAULT_NAV_LABELS = Object.fromEntries(
    DEFAULT_CONFIG.preferences.navigation.map((item) => [item.id, item.label])
);

const Layout = () => {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [darkMode, setDarkMode] = useState(localStorage.getItem('theme') === 'dark');
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const searchRef = useRef();
  const searchInputRef = useRef();

  const isMobile = useMediaQuery('(max-width: 768px)');

  // Закрываем меню при переходе на десктоп
  useEffect(() => {
    if (!isMobile) {
      setMenuOpen(false);
      setSearchOpen(false);
    }
  }, [isMobile]);

  // Тёмная тема
  useEffect(() => {
    document.body.classList.toggle('dark', darkMode);
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Блокировка скролла при открытом меню
  useEffect(() => {
    document.body.classList.toggle('menu-open', menuOpen);
  }, [menuOpen]);

  // Автофокус на поиск при открытии
  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      setTimeout(() => searchInputRef.current.focus(), 100);
    }
  }, [searchOpen]);

  // Поиск с задержкой
  useEffect(() => {
    const delay = setTimeout(() => {
      if (query.trim()) {
        search(query).then((data) => setSuggestions(data.slice(0, 6)));
      } else {
        setSuggestions([]);
      }
    }, 300);
    return () => clearTimeout(delay);
  }, [query]);

  const { config } = useConfig();
  const t = useTerm();
  const features = config?.features || {};

  // Резервный список навигации — из дефолтной конфигурации
  // (раньше дублировался здесь и рассинхронизировался с configSlice)
  const defaultNavItems = useMemo(() => DEFAULT_CONFIG.preferences.navigation, []);

  const navItems = useMemo(() => {
    const configNav = config?.preferences?.navigation || [];
    const source = configNav.length > 0 ? configNav : defaultNavItems;
    return source
      .filter(item => item.enabled !== false)
      .filter(item => {
        // Пункт скрыт, если соответствующий модуль выключен в features
        const featureKey = NAV_FEATURES[item.id];
        return !featureKey || features[featureKey] !== false;
      })
      .map(item => {
        const mapped =
          item.group === true
            ? { id: item.id, label: item.label, icon: item.icon, group: true, enabled: item.enabled }
            : item.group && typeof item.group === 'string'
              ? { id: item.id, path: item.id, label: item.label, icon: item.icon, group: item.group, enabled: item.enabled }
              : { id: item.id, path: item.id, label: item.label, icon: item.icon, enabled: item.enabled };
        // Терминология: подменяем подпись, только если пользователь не переименовывал пункт
        const termKey = NAV_TERMS[item.id];
        if (termKey && item.label === DEFAULT_NAV_LABELS[item.id]) {
          mapped.label = t(termKey, 'plural', mapped.label);
        }
        return mapped;
      });
  }, [config, defaultNavItems, features, t]);

  // Заголовок страницы – мемоизирован
  const sectionTitle = useMemo(() => {
    const currentPath = location.pathname;
    const found = navItems.find(item => item.path === currentPath);
    if (found) return found.label;
    const foundByPrefix = navItems.find(item => currentPath.startsWith(item.path) && item.path !== '/');
    if (foundByPrefix) return foundByPrefix.label;
    const fallbackMap = {
      '/settings/widgets': 'Виджеты',
      '/settings/navigation': 'Редактор меню',
    };
    return fallbackMap[currentPath] || 'Wash CRM';
  }, [location.pathname, navItems]);

  // Мемоизация колбэков
  const handleCloseSidebar = useCallback(() => {
    setMenuOpen(false);
  }, []);

  const handleLogout = useCallback(() => {
    logout();
    navigate('/login');
  }, [logout, navigate]);

  return (
      <>
        <div className="app-layout">
          <Sidebar
              isOpen={menuOpen}
              onClose={handleCloseSidebar}
              navItems={navItems}
              isMobile={isMobile}
          />

          <main className="main-content">
            <header className="topbar">
              <div className="left-section">
                {isMobile && (
                    <button className="hamburger" onClick={() => setMenuOpen(!menuOpen)}>
                      <HamburgerIcon width={28} height={28} color="currentColor" />
                    </button>
                )}
                <div className="section-title">{sectionTitle}</div>
              </div>

              {!isMobile && (
                  <div className="search-wrapper">
                    <div className="search-box">
                      <SearchIcon width={18} height={18} color="var(--text-muted, #6c757d)" />
                      <input
                          ref={searchRef}
                          type="text"
                          placeholder="Поиск..."
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                      />
                      {suggestions.length > 0 && (
                          <div className="search-suggestions">
                            {suggestions.map((item, idx) => (
                                <div key={idx} onClick={() => setQuery(item.text)}>
                                  {item.type === 'client' && '👤 '}
                                  {item.text}
                                </div>
                            ))}
                          </div>
                      )}
                    </div>
                  </div>
              )}

              <div className="top-actions">
                {isMobile && (
                    <button
                        className="btn btn-sm search-toggle"
                        onClick={() => setSearchOpen(!searchOpen)}
                    >
                      <SearchIcon width={20} height={20} color="currentColor" />
                    </button>
                )}
                <button className="btn btn-sm" onClick={() => setDarkMode(!darkMode)}>
                  {darkMode ? '☀️' : '🌙'}
                </button>
                <button className="btn btn-sm position-relative">
                  <span role="img" aria-label="уведомления">🔔</span>
                </button>
                <div className="user-avatar">
                  <img src="https://i.pravatar.cc/36" alt="avatar" />
                  <div className="muted d-none d-sm-inline">{user?.name || 'Администратор'}</div>
                </div>
                <button className="btn btn-sm btn-outline-danger" onClick={handleLogout}>
                  <i className="bi bi-box-arrow-right"></i>
                </button>
              </div>
            </header>

            {isMobile && searchOpen && (
                <div className="mobile-search">
                  <div className="mobile-search-box">
                    <SearchIcon width={18} height={18} color="var(--text-muted, #6c757d)" />
                    <input
                        ref={searchInputRef}
                        type="text"
                        placeholder="Поиск..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                    <button className="mobile-search-close" onClick={() => setSearchOpen(false)}>
                      <CloseIcon width={20} height={20} color="currentColor" />
                    </button>
                    {suggestions.length > 0 && (
                        <div className="search-suggestions">
                          {suggestions.map((item, idx) => (
                              <div key={idx} onClick={() => setQuery(item.text)}>
                                {item.type === 'client' && '👤 '}
                                {item.text}
                              </div>
                          ))}
                        </div>
                    )}
                  </div>
                </div>
            )}

            <section className="content">
              <Outlet />
            </section>
          </main>
        </div>
      </>
  );
};

export default Layout;