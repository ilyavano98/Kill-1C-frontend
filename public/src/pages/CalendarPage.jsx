import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Container, Button, Spinner, Modal, ListGroup } from 'react-bootstrap';
import {
    getAppointments,
    getClients,
    getServices,
    getCars,
    getEmployees,
    getWashBays,
    createAppointment,
    updateAppointment,
} from '../api/api';
import { getDateObject, formatDateTime } from '../functions/Functions';
import { AppointmentModal } from '../modals/AppointmentModal';
import { useNotification } from '../components/NotificationProvider';
import { useMediaQuery } from '../hooks/useMediaQuery';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    useDraggable,
    useDroppable,
    DragOverlay,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';

// ----- Вспомогательные функции для работы с датами и календарём -----

/**
 * Возвращает количество дней в месяце.
 * @param {number} year - Год.
 * @param {number} month - Месяц (0-11).
 * @returns {number} Количество дней в месяце.
 */
const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();

/**
 * Возвращает номер дня недели для первого дня месяца (0 - воскресенье).
 * @param {number} year - Год.
 * @param {number} month - Месяц (0-11).
 * @returns {number} Номер дня недели (0-6).
 */
const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

/**
 * Форматирует время из строки даты в формат "ЧЧ:ММ".
 * @param {string} dateStr - Строка с датой и временем.
 * @returns {string} Время в формате "ЧЧ:ММ" или пустая строка при ошибке.
 */
const formatTime = (dateStr) => {
    if (!dateStr) return '';
    const date = getDateObject(dateStr);
    if (!date || isNaN(date.getTime())) return '';
    return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
};

/**
 * Получает ключ для группировки записей в формате "YYYY-MM-DD".
 * @param {string} dateStr - Строка с датой и временем.
 * @returns {string} Ключ в формате "YYYY-MM-DD" или пустая строка при ошибке.
 */
const getDateKey = (dateStr) => {
    if (!dateStr) return '';
    const date = getDateObject(dateStr);
    if (!date || isNaN(date.getTime())) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

// Названия дней недели с понедельника по воскресенье
const weekDays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

// ----- Компонент перетаскиваемой записи (используется внутри ячеек календаря) -----
const DraggableAppointment = ({ id, children, disabled }) => {
    // Хук useDraggable из dnd-kit позволяет сделать элемент перетаскиваемым.
    // id — уникальный идентификатор (строка), disabled — отключает перетаскивание (на мобилках).
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useDraggable({
        id: id.toString(),
        disabled,
    });

    // Стили применяются во время перетаскивания: убираем прозрачность исходного элемента
    // и добавляем плавную анимацию.
    const style = {
        transform: CSS.Transform.toString(transform),
        transition: isDragging ? 'none' : 'transform 0.2s ease',
        opacity: isDragging ? 0 : 1,   // полностью скрываем оригинал, пока он перетаскивается (вместо него показывается DragOverlay)
        cursor: disabled ? 'default' : 'grab',
        touchAction: 'none',
    };

    return (
        <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
            {children}
        </div>
    );
};

// ----- Компонент ячейки дня (принимает записи) -----
const DroppableDay = ({ id, children }) => {
    // useDroppable — позволяет элементу принимать перетаскиваемые объекты.
    // isOver — сигнализирует, что над ячейкой находится перетаскиваемый объект.
    const { setNodeRef, isOver } = useDroppable({ id: id.toString() });

    return (
        <div
            ref={setNodeRef}
            className={`calendar-cell ${isOver ? 'drop-over' : ''}`}
            style={{ position: 'relative', overflow: 'visible' }} // overflow: visible — чтобы перетаскиваемые элементы не обрезались
        >
            {children}
        </div>
    );
};

// ----- Главный компонент страницы календаря -----
const CalendarPage = () => {
    // ----- Состояния данных -----
    const [appointments, setAppointments] = useState([]); // все записи (Appointments)
    const [clients, setClients] = useState([]);          // клиенты для отображения имён
    const [services, setServices] = useState([]);        // услуги для отображения
    const [cars, setCars] = useState([]);                // автомобили
    const [employees, setEmployees] = useState([]);      // сотрудники
    const [bays, setBays] = useState([]);                // моечные места

    const [loading, setLoading] = useState(true);        // флаг загрузки
    const [currentDate, setCurrentDate] = useState(new Date()); // текущий отображаемый месяц/год

    // ----- Состояния модального окна редактирования/создания записи -----
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);        // редактируемая запись (null — создание)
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

    const { addNotification } = useNotification();       // хук для всплывающих уведомлений
    const isMobile = useMediaQuery('(max-width: 768px)'); // определение мобильного устройства

    // ----- Состояния для модалки выбора свободного слота (при конфликте перетаскивания) -----
    const [showSlotPicker, setShowSlotPicker] = useState(false);
    const [slotPickerData, setSlotPickerData] = useState({
        targetDateKey: '',
        freeSlots: [],
        appointmentId: null,
    });

    // Состояние для DragOverlay (показывает копию перетаскиваемой записи поверх всего)
    const [activeId, setActiveId] = useState(null);

    // ----- Демо-данные о занятых слотах (позже заменим на реальный API) -----
    const [busySlots, setBusySlots] = useState({});

    // Генерация случайных занятых слотов на несколько дней для демонстрации
    useEffect(() => {
        const today = new Date();
        const year = today.getFullYear();
        const month = today.getMonth();
        const day = today.getDate();

        const generateBusy = () => {
            const busy = {};
            for (let d = -2; d <= 5; d++) {
                const date = new Date(year, month, day + d);
                const key = getDateKey(date.toISOString());
                const count = Math.floor(Math.random() * 3) + 1;
                const slots = [];
                for (let i = 0; i < count; i++) {
                    const hour = 9 + Math.floor(Math.random() * 10);
                    const minute = Math.random() > 0.5 ? '00' : '30';
                    slots.push(`${String(hour).padStart(2, '0')}:${minute}`);
                }
                busy[key] = slots;
            }
            setBusySlots(busy);
        };
        generateBusy();
    }, []);

    // ----- Функция получения занятых слотов для дня (исключая текущую запись) -----
    const getOccupiedSlotsForDay = (dateKey, excludeId = null) => {
        const occupied = [];
        appointments.forEach(app => {
            if (excludeId && app.id === excludeId) return;
            const appDateKey = getDateKey(app.dateTime);
            if (appDateKey === dateKey) {
                const date = getDateObject(app.dateTime);
                if (date) {
                    const hours = String(date.getHours()).padStart(2, '0');
                    const minutes = String(date.getMinutes()).padStart(2, '0');
                    occupied.push(`${hours}:${minutes}`);
                }
            }
        });
        return occupied;
    };

    /**
     * Возвращает список свободных слотов для указанного дня.
     * @param {string} dateKey - Ключ дня в формате YYYY-MM-DD.
     * @param {number|null} excludeId - ID записи, которую нужно исключить из занятых (для перемещения).
     * @returns {string[]} Массив строк времени (например, ["08:00", "08:30", ...]).
     */
    const getFreeSlots = (dateKey, excludeId = null) => {
        const occupied = getOccupiedSlotsForDay(dateKey, excludeId);
        const allSlots = [];
        for (let hour = 0; hour <= 23; hour++) {
            for (let minute of ['00', '30']) {
                const timeStr = `${String(hour).padStart(2, '0')}:${minute}`;
                allSlots.push(timeStr);
            }
        }
        return allSlots.filter(slot => !occupied.includes(slot));
    };

    // Настройка сенсоров для DnD (PointerSensor и KeyboardSensor)
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), // активация после смещения 5px
        useSensor(KeyboardSensor)
    );

    // ----- Загрузка данных с сервера -----
    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            // Параллельный запрос всех необходимых данных
            const [appointmentsData, clientsData, servicesData, carsData, employeesData, baysData] = await Promise.all([
                getAppointments(),
                getClients(),
                getServices(),
                getCars(),
                getEmployees(),
                getWashBays(),
            ]);
            setAppointments(Array.isArray(appointmentsData) ? appointmentsData : appointmentsData?.data || []);
            setClients(Array.isArray(clientsData) ? clientsData : clientsData?.data || []);
            setServices(Array.isArray(servicesData) ? servicesData : servicesData?.data || []);
            setCars(Array.isArray(carsData) ? carsData : carsData?.data || []);
            setEmployees(Array.isArray(employeesData) ? employeesData : employeesData?.data || []);
            setBays(Array.isArray(baysData) ? baysData : baysData?.data || []);
        } catch (e) {
            console.error('LOAD CALENDAR ERROR:', e);
            addNotification('Ошибка загрузки данных', 'danger');
        } finally {
            setLoading(false);
        }
    };

    // ----- Переключение месяца -----
    const prevMonth = () => setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    const nextMonth = () => setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    const goToday = () => setCurrentDate(new Date());

    // Группировка записей по дням (мемоизировано, пересчитывается только при изменении appointments)
    const groupedAppointments = useMemo(() => {
        const groups = {};
        appointments.forEach(app => {
            if (!app.dateTime) return;
            const key = getDateKey(app.dateTime);
            if (!key) return;
            if (!groups[key]) groups[key] = [];
            groups[key].push(app);
        });
        // Сортируем записи внутри каждого дня по времени
        Object.keys(groups).forEach(key => {
            groups[key].sort((a, b) => {
                const dateA = getDateObject(a.dateTime);
                const dateB = getDateObject(b.dateTime);
                return (dateA?.getTime() || 0) - (dateB?.getTime() || 0);
            });
        });
        return groups;
    }, [appointments]);

    // ----- Вспомогательные функции для отображения имён по ID -----
    const getClientName = (id) => clients.find(c => c.id === id)?.name || id || '—';
    const getClientPhone = (id) => clients.find(c => c.id === id)?.phone || '—';
    const getServiceName = (id) => services.find(s => s.id === id)?.name || id || '—';
    const getCarPlate = (id) => cars.find(c => c.id === id)?.plate || id || '—';
    const getEmployeeName = (id) => employees.find(e => e.id === id)?.name || id || '—';
    const getBayName = (id) => bays.find(b => b.id === id)?.name || id || '—';

    // ----- Обработчики открытия/закрытия модалки редактирования -----
    const handleAppointmentClick = (app) => {
        // При клике на запись открываем модалку с предзаполненными данными
        setEditing(app);
        setForm({
            dateTime: app.dateTime || '',
            clientId: app.clientId || '',
            carId: app.carId || '',
            serviceId: app.serviceId || '',
            employeeId: app.employeeId || '',
            status: app.status || 'pending',
            price: app.price || '',
            comment: app.comment || '',
            washBayId: app.washBayId || '',
        });
        setShowModal(true);
    };

    // Создание записи для конкретного дня (через кнопку «+» в ячейке)
    const handleCreateForDay = (year, month, day) => {
        const dateObj = new Date(year, month, day);
        const now = new Date();
        dateObj.setHours(now.getHours(), now.getMinutes(), 0, 0);
        const formattedDate = dateObj.toISOString().slice(0, 16); // формат для input datetime-local
        setEditing(null);
        setForm({
            dateTime: formattedDate,
            clientId: '',
            carId: '',
            serviceId: '',
            employeeId: '',
            status: 'pending',
            price: '',
            comment: '',
            washBayId: '',
        });
        setShowModal(true);
    };

    // Создание на сегодня (для мобильной кнопки «+»)
    const handleCreateToday = () => {
        const now = new Date();
        const formattedDate = now.toISOString().slice(0, 16);
        setEditing(null);
        setForm({
            dateTime: formattedDate,
            clientId: '',
            carId: '',
            serviceId: '',
            employeeId: '',
            status: 'pending',
            price: '',
            comment: '',
            washBayId: '',
        });
        setShowModal(true);
    };

    // Сохранение (создание или обновление) записи
    const saveAppointment = async () => {
        // ... проверка пересечений
        const newDateTime = new Date(form.dateTime);
        const targetDateKey = getDateKey(form.dateTime);
        const conflicting = appointments.filter(app =>
            app.id !== editing?.id &&
            getDateKey(app.dateTime) === targetDateKey &&
            Math.abs(new Date(app.dateTime) - newDateTime) < 30 * 60 * 1000 // 30 минут
        );

        if (conflicting.length > 0) {
            // Показать предупреждение (через модалку или confirm)
            if (!window.confirm('На это время уже есть запись. Продолжить?')) {
                return;
            }
        }
        try {
            const payload = { ...form, price: Number(form.price) };
            if (editing) {
                await updateAppointment(editing.id, payload);
                addNotification('Запись обновлена', 'success');
            } else {
                await createAppointment(payload);
                addNotification('Запись создана', 'success');
            }
            setShowModal(false);
            setEditing(null);
            // Сброс формы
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
            await loadData(); // обновляем данные после сохранения
        } catch (e) {
            console.error('SAVE ERROR:', e);
            addNotification('Ошибка сохранения', 'danger');
        }
    };

    // ----- Обработчики перетаскивания (DnD) -----
    const handleDragStart = (event) => {
        setActiveId(event.active.id); // запоминаем ID перетаскиваемого элемента для DragOverlay
    };

    // ----- Обработчики перетаскивания (DnD) -----
    const handleDragEnd = useCallback(
        async (event) => {
            const { active, over } = event;
            setActiveId(null);
            if (!over) return;

            const appointmentId = active.id;
            const targetDateKey = over.id;

            const appointment = appointments.find((a) => a.id.toString() === appointmentId);
            if (!appointment) return;

            // Проверяем, что день изменился
            const originalDateKey = getDateKey(appointment.dateTime);
            if (originalDateKey === targetDateKey) return;

            const oldDate = getDateObject(appointment.dateTime);
            if (!oldDate) return;

            const hours = String(oldDate.getHours()).padStart(2, '0');
            const minutes = String(oldDate.getMinutes()).padStart(2, '0');
            const timeStr = `${hours}:${minutes}`;

            // Исключаем текущую запись из занятых слотов
            const freeSlots = getFreeSlots(targetDateKey, appointment.id);
            const isSlotFree = freeSlots.includes(timeStr);

            if (isSlotFree) {
                const targetDateParts = targetDateKey.split('-').map(Number);
                const newDate = new Date(targetDateParts[0], targetDateParts[1] - 1, targetDateParts[2]);
                newDate.setHours(oldDate.getHours(), oldDate.getMinutes(), 0, 0);

                // Формируем строку без временной зоны (локальное время)
                const year = newDate.getFullYear();
                const month = String(newDate.getMonth() + 1).padStart(2, '0');
                const day = String(newDate.getDate()).padStart(2, '0');
                const hoursStr = String(newDate.getHours()).padStart(2, '0');
                const minutesStr = String(newDate.getMinutes()).padStart(2, '0');
                const newDateTime = `${year}-${month}-${day}T${hoursStr}:${minutesStr}:00`;

                try {
                    await updateAppointment(appointment.id, { ...appointment, dateTime: newDateTime });
                    addNotification('Запись перемещена', 'success');
                    await loadData();
                } catch (err) {
                    console.error('DRAG UPDATE ERROR:', err);
                    addNotification('Ошибка перемещения записи', 'danger');
                }
            } else {
                // Слот занят – открываем модалку выбора свободного слота
                setSlotPickerData({
                    targetDateKey,           // теперь имя совпадает с тем, что используется в handleSlotSelect
                    freeSlots: freeSlots,
                    appointmentId: appointment.id.toString(),
                });
                setShowSlotPicker(true);
            }
        },
        [appointments, addNotification, loadData, updateAppointment, busySlots]
    );

// Обработчик выбора слота в модалке
    const handleSlotSelect = async (selectedTime) => {
        const { targetDateKey, appointmentId } = slotPickerData;
        if (!targetDateKey || !appointmentId) {
            addNotification('Ошибка: не удалось определить день или запись', 'danger');
            return;
        }

        const appointment = appointments.find((a) => a.id.toString() === appointmentId);
        if (!appointment) {
            addNotification('Запись не найдена', 'danger');
            return;
        }

        const oldDate = getDateObject(appointment.dateTime);
        if (!oldDate) return;

        const [hours, minutes] = selectedTime.split(':').map(Number);
        const targetDateParts = targetDateKey.split('-').map(Number);
        const newDate = new Date(targetDateParts[0], targetDateParts[1] - 1, targetDateParts[2]);
        newDate.setHours(hours, minutes, 0, 0);

        // Формируем строку без временной зоны (локальное время)
        const year = newDate.getFullYear();
        const month = String(newDate.getMonth() + 1).padStart(2, '0');
        const day = String(newDate.getDate()).padStart(2, '0');
        const hoursStr = String(newDate.getHours()).padStart(2, '0');
        const minutesStr = String(newDate.getMinutes()).padStart(2, '0');
        const newDateTime = `${year}-${month}-${day}T${hoursStr}:${minutesStr}:00`;

        try {
            await updateAppointment(appointment.id, { ...appointment, dateTime: newDateTime });
            addNotification('Запись перемещена на выбранное время', 'success');
            await loadData();
        } catch (err) {
            console.error('SLOT UPDATE ERROR:', err);
            addNotification('Ошибка обновления записи', 'danger');
        } finally {
            setShowSlotPicker(false);
            setSlotPickerData({ targetDateKey: '', freeSlots: [], appointmentId: null });
        }
    };

    // Получаем перетаскиваемую запись для DragOverlay (отображается поверх календаря во время перетаскивания)
    const activeAppointment = activeId ? appointments.find(a => a.id.toString() === activeId) : null;

    // ----- Рендер календаря -----
    const renderCalendar = () => {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        const daysInMonth = getDaysInMonth(year, month);
        const firstDay = getFirstDayOfMonth(year, month);
        const today = new Date();
        // Смещение для начала недели с понедельника (перенос воскресенья в конец)
        const startOffset = firstDay === 0 ? 6 : firstDay - 1;

        const cells = [];
        // Пустые ячейки до начала месяца
        for (let i = 0; i < startOffset; i++) {
            cells.push(<div key={`empty-${i}`} className="calendar-cell empty"></div>);
        }

        // Ячейки для каждого дня месяца
        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            const key = getDateKey(date.toISOString().split('T')[0]);
            const dayAppointments = groupedAppointments[key] || [];
            const isToday = date.toDateString() === today.toDateString();

            cells.push(
                <DroppableDay key={day} id={key}>
                    <div className="day-number">{day}</div>
                    <div className="day-appointments">
                        {dayAppointments.map((app) => (
                            <DraggableAppointment
                                key={app.id}
                                id={app.id.toString()}
                                disabled={isMobile} // на мобилках перетаскивание отключено
                            >
                                <div
                                    className="appointment-item"
                                    onClick={() => handleAppointmentClick(app)}
                                    title="Нажмите для просмотра деталей"
                                >
                                    <span className="app-time">{formatTime(app.dateTime)}</span>
                                    <span className="app-client">{getClientName(app.clientId)}</span>
                                    <span className="app-phone">{getClientPhone(app.clientId)}</span>
                                </div>
                            </DraggableAppointment>
                        ))}
                        {dayAppointments.length === 0 && <div className="no-appointments">—</div>}
                    </div>
                    {/* Кнопка «+» для быстрого создания записи (только на ПК) */}
                    <button
                        className="add-appointment-btn"
                        onClick={() => handleCreateForDay(year, month, day)}
                        title="Добавить запись"
                    >
                        +
                    </button>
                </DroppableDay>
            );
        }
        return cells;
    };

    // Индикатор загрузки
    if (loading) {
        return (
            <Container className="text-center my-5">
                <Spinner animation="border" variant="primary" />
                <p className="mt-2">Загрузка записей...</p>
            </Container>
        );
    }

    return (
        <>
            <Container fluid className="py-4">
                {/* Панель управления месяцем и кнопками */}
                <div className="d-flex flex-wrap align-items-center justify-content-between mb-4">
                    <h2>Календарь записей</h2>
                    <div className="d-flex flex-wrap align-items-center gap-2">
                        {/* Мобильная кнопка «+» */}
                        {isMobile && (
                            <Button className="mobile-add-btn" onClick={handleCreateToday} title="Добавить запись">
                                +
                            </Button>
                        )}
                        <Button variant="outline-secondary" size={isMobile ? 'sm' : 'md'} onClick={goToday}>
                            Сегодня
                        </Button>
                        <Button variant="outline-secondary" size={isMobile ? 'sm' : 'md'} onClick={prevMonth}>
                            ←
                        </Button>
                        <span className="align-self-center fw-bold month-label">
                            {currentDate.toLocaleString('ru-RU', { month: 'long', year: 'numeric' })}
                        </span>
                        <Button variant="outline-secondary" size={isMobile ? 'sm' : 'md'} onClick={nextMonth}>
                            →
                        </Button>
                    </div>
                </div>

                {/* Сетка календаря */}
                <div className="calendar-grid">
                    {/* Заголовки дней недели */}
                    {weekDays.map((day) => (
                        <div key={day} className="calendar-header">{day}</div>
                    ))}
                    {/* DndContext — корневой контекст для перетаскивания */}
                    <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                    >
                        {renderCalendar()}
                        {/* DragOverlay — показывает копию перетаскиваемой записи поверх всего */}
                        <DragOverlay>
                            {activeAppointment ? (
                                <div
                                    className="appointment-item"
                                    style={{
                                        background: 'var(--card, #ffffff)',
                                        boxShadow: '0 8px 30px rgba(0,0,0,0.2)',
                                        border: '1px solid var(--accent, #2563eb)',
                                        borderRadius: '6px',
                                        padding: '4px 8px',
                                        pointerEvents: 'none',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        fontSize: '0.7rem',
                                    }}
                                >
                                    <span className="app-time">{formatTime(activeAppointment.dateTime)}</span>
                                    <span className="app-client">{getClientName(activeAppointment.clientId)}</span>
                                    <span className="app-phone">{getClientPhone(activeAppointment.clientId)}</span>
                                </div>
                            ) : null}
                        </DragOverlay>
                    </DndContext>
                </div>
            </Container>

            {/* Модалка выбора свободного слота при конфликте */}
            <Modal show={showSlotPicker} onHide={() => setShowSlotPicker(false)}>
                <Modal.Header closeButton>
                    <Modal.Title>Выберите свободное время</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <p className="mb-2 small text-muted">
                        Для <strong>{slotPickerData.targetDateKey}</strong> выберите свободный слот:
                    </p>
                    <div className="d-flex flex-wrap gap-2">
                        {slotPickerData.freeSlots.map((time) => (
                            <button
                                key={time}
                                className="btn btn-outline-primary btn-sm slot-chip"
                                onClick={() => handleSlotSelect(time)}
                            >
                                {time}
                            </button>
                        ))}
                        {slotPickerData.freeSlots.length === 0 && (
                            <p className="text-muted">На этот день нет свободных слотов</p>
                        )}
                    </div>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowSlotPicker(false)}>
                        Отмена
                    </Button>
                </Modal.Footer>
            </Modal>

            {/* Модалка редактирования/создания записи */}
            <AppointmentModal
                show={showModal}
                onHide={() => setShowModal(false)}
                editing={editing}
                form={form}
                setForm={setForm}
                clients={clients}
                cars={cars}
                services={services}
                employees={employees}
                bays={bays}
                onSave={saveAppointment}
                loading={false}
            />
        </>
    );
};

export default CalendarPage;