import React, {useState, useEffect, useRef, useMemo} from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  createAppointment,
  getCars,
  getClients,
  getEmployees,
  getServices,
  getWashBays,
  search,
} from '../api/api';
import { AppointmentModal } from '../modals/AppointmentModal';
import { Alert } from 'react-bootstrap';
import Sidebar from '../components/Sidebar';
import { useMediaQuery } from '../hooks/useMediaQuery';
import HamburgerIcon from '../components/icons/HamburgerIcon';
import SearchIcon from '../components/icons/SearchIcon';
import CloseIcon from '../components/icons/CloseIcon';
import {useConfig} from "../hooks/useConfig";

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

  // Состояния для справочников
  const [clients, setClients] = useState([]);
  const [cars, setCars] = useState([]);
  const [services, setServices] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [bays, setBays] = useState([]);

  // Состояния для модального окна записи
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    dateTime: '',
    clientId: '',
    carId: '',
    serviceId: '',
    employeeId: '',
    status: 'pending',
    price: '',
    comment: '',
    washBayId: '',
  });
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState({ show: false, message: '', variant: 'success' });

  // Загрузка данных
  const load = async () => {
    setLoading(true); // можно добавить, чтобы показывать индикатор, но не обязательно
    try {
      const [clientsData, carsData, servicesData, employeesData, baysData] = await Promise.all([
        getClients(),
        getCars(),
        getServices(),
        getEmployees(),
        getWashBays(),
      ]);
      setClients(Array.isArray(clientsData) ? clientsData : clientsData?.data || []);
      setCars(Array.isArray(carsData) ? carsData : carsData?.data || []);
      setServices(Array.isArray(servicesData) ? servicesData : servicesData?.data || []);
      setEmployees(Array.isArray(employeesData) ? employeesData : employeesData?.data || []);
      setBays(Array.isArray(baysData) ? baysData : baysData?.data || []);
    } catch (e) {
      console.error('LOAD ERROR:', e);
    } finally {
      setLoading(false); // <-- добавляем эту строку
    }
  };

  useEffect(() => {
    load();
  }, []);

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

  // Уведомления
  const showNotification = (message, variant = 'success') => {
    setNotification({ show: true, message, variant });
    setTimeout(() => setNotification((prev) => ({ ...prev, show: false })), 3000);
  };

  // Сохранение записи
  const save = async () => {
    try {
      const payload = { ...form, price: Number(form.price) };
      await createAppointment(payload);
      showNotification('Запись успешно создана', 'success');
      setShow(false);
      setEditing(null);
      setForm({
        dateTime: '',
        clientId: '',
        carId: '',
        serviceId: '',
        employeeId: '',
        status: 'pending',
        price: '',
        comment: '',
        washBayId: '',
      });
      await load();
    } catch (e) {
      console.error('SAVE ERROR:', e);
      showNotification('Ошибка при сохранении записи', 'danger');
    }
  };

  // Заголовок страницы
  const getSectionTitle = () => {
    const path = location.pathname;
    const map = {
      '/': 'Дашборд',
      '/clients': 'Клиенты',
      '/cars': 'Автомобили',
      '/services': 'Услуги',
      '/employees': 'Сотрудники',
      '/appointments': 'Записи',
      '/shifts': 'Смены',
      '/carwashes': 'Мойки',
      '/washbays': 'Моечные места',
      '/load-dashboard': 'Загрузка моек',
    };
    return map[path] || 'Wash CRM';
  };

  // внутри Layout, после получения config из useConfig()
  const { config } = useConfig();

  const defaultNavItems = [
    { path: '/', icon: 'bi-speedometer2', label: 'Дашборд', enabled: true },
    { path: '/clients', icon: 'bi-people', label: 'Клиенты', enabled: true },
    { path: '/cars', icon: 'bi-car-front', label: 'Автомобили', enabled: true },
    { path: '/services', icon: 'bi-tools', label: 'Услуги', enabled: true },
    { path: '/employees', icon: 'bi-person-badge', label: 'Сотрудники', enabled: true },
    { path: '/receipts', icon: 'bi-arrow-down-circle', label: 'Поступление товаров', enabled: true },
    { path: '/appointments', icon: 'bi-calendar-check', label: 'Записи', enabled: true },
    // Группа "Склад"
    { id: 'group-warehouse', label: 'Склад', icon: 'bi-box-seam', enabled: true, group: true },
    { id: '/receipts', label: 'Поступление товаров', icon: 'bi-arrow-down-circle', enabled: true, group: 'Склад' },
    { id: '/disposals', label: 'Списание товаров', icon: 'bi-arrow-up-circle', enabled: true, group: 'Склад' },
    { id: '/transfers', label: 'Перемещение товаров', icon: 'bi-arrow-left-right', enabled: true, group: 'Склад' },
    { id: '/inventory', label: 'Инвентаризация', icon: 'bi-clipboard-check', enabled: true, group: 'Склад' },
    { id: '/warehouse-items', label: 'Товары', icon: 'bi-box', enabled: true, group: 'Склад' },
    { id: '/counterparties', label: 'Контрагенты', icon: 'bi-building', enabled: true, group: 'Склад' },
    { id: '/warehouses', label: 'Склады', icon: 'bi-warehouse', enabled: true, group: 'Склад' },
    { id: '/units', label: 'Единицы измерения', icon: 'bi-rulers', enabled: true, group: 'Склад' },

    { path: '/shifts', icon: 'bi-clock', label: 'Смены', enabled: true },
    { path: '/carwashes', icon: 'bi-building', label: 'Мойки', enabled: true },
    { path: '/washbays', icon: 'bi-geo-alt', label: 'Моечные места', enabled: true },
    { path: '/load-dashboard', icon: 'bi-calendar-week', label: 'Загрузка моек', enabled: true },
    { path: '/calendar', icon: 'bi-calendar3', label: 'Календарь', enabled: true },
    ...(user?.role === 'ROLE_ADMIN' ? [{ path: '/settings', icon: 'bi-gear', label: 'Настройки', enabled: true }] : []),
  ];

// Приводим конфиг к формату { path, icon, label, enabled }
  const configNav = config?.preferences?.navigation || [];
  let navItems = [];

  if (configNav.length > 0) {
    navItems = configNav
        .filter(item => item.enabled !== false)
        .map(item => {
          // Если это заголовок группы (group === true)
          if (item.group === true) {
            return {
              id: item.id,
              label: item.label,
              icon: item.icon,
              group: true,
              enabled: item.enabled,
            };
          }
          // Если это дочерний элемент группы (group — строка)
          if (item.group && typeof item.group === 'string') {
            return {
              id: item.id,
              path: item.id, // путь совпадает с id
              label: item.label,
              icon: item.icon,
              group: item.group, // например, 'Склад'
              enabled: item.enabled,
            };
          }
          // Обычный пункт без группы
          return {
            id: item.id,
            path: item.id,
            label: item.label,
            icon: item.icon,
            enabled: item.enabled,
          };
        });
  } else {
    // Если конфиг пуст, используем дефолтный
    navItems = defaultNavItems.filter(item => item.enabled !== false);
  }

  // Заголовок страницы – читаем из конфига меню
  const sectionTitle = useMemo(() => {
    const currentPath = location.pathname;
    // Ищем точное совпадение в navItems
    const found = navItems.find(item => item.path === currentPath);
    if (found) return found.label;
    // Ищем по префиксу (для вложенных страниц, например /settings/widgets)
    const foundByPrefix = navItems.find(item => currentPath.startsWith(item.path) && item.path !== '/');
    if (foundByPrefix) return foundByPrefix.label;
    // Резервный объект для страниц, которых нет в меню (админские подстраницы)
    const fallbackMap = {
      '/settings/widgets': 'Виджеты',
      '/settings/navigation': 'Редактор меню',
    };
    return fallbackMap[currentPath] || 'Wash CRM';
  }, [location.pathname, navItems]);

  // Выход
  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Открыть модалку создания записи
  const handleCreateClick = () => {
    setEditing(null);
    setForm({
      dateTime: '',
      clientId: '',
      carId: '',
      serviceId: '',
      employeeId: '',
      status: 'pending',
      price: '',
      comment: '',
      washBayId: '',
    });
    setLoading(false); // <-- добавляем, чтобы снять блокировку
    setShow(true);
    setMenuOpen(false);
  };

  return (
      <>
        {notification.show && (
            <div
                style={{
                  position: 'fixed',
                  bottom: '20px',
                  right: '20px',
                  zIndex: 9999,
                  minWidth: '250px',
                }}
            >
              <Alert
                  variant={notification.variant}
                  onClose={() => setNotification({ ...notification, show: false })}
                  dismissible
              >
                {notification.message}
              </Alert>
            </div>
        )}

        <div className="app-layout">
          <Sidebar
              isOpen={menuOpen}
              onClose={() => setMenuOpen(false)}
              navItems={navItems}
              onCreateClick={handleCreateClick}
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

              {/* Поиск на десктопе — всегда виден */}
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
                {/* Кнопка поиска для мобилок */}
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

            {/* Мобильный поиск (раскрывается сверху) */}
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

        <AppointmentModal
            show={show}
            onHide={() => setShow(false)}
            editing={editing}
            form={form}
            setForm={setForm}
            clients={clients}
            cars={cars}
            services={services}
            employees={employees}
            bays={bays}
            onSave={save}
            loading={loading}
        />
      </>
  );
};

export default Layout;