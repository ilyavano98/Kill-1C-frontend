import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Container, Button, Spinner, Modal } from 'react-bootstrap';
import {
    getVisits,
    getClients,
    getServices,
    getCars,
    getEmployees,
    getResources,
    createVisit,
    updateVisit,
} from '../../api/api';
import { getDateObject, formatDateTime } from '../../functions/Functions';
import { AppointmentModal } from '../../modals/AppointmentModal';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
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

// ---- Утилиты для дат ----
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
 * Получает ключ для группировки визитов в формате "YYYY-MM-DD".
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

// ---- Компоненты перетаскивания ----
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
        opacity: isDragging ? 0 : 1,
        cursor: disabled ? 'default' : 'grab',
        touchAction: 'none',
    };

    return (
        <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
            {children}
        </div>
    );
};

//Компонент ячейки дня (принимает визиты)
const DroppableDay = ({ id, children }) => {
    // useDroppable — позволяет элементу принимать перетаскиваемые объекты.
    // isOver — сигнализирует, что над ячейкой находится перетаскиваемый объект.
    const { setNodeRef, isOver } = useDroppable({ id: id.toString() });
    return (
        <div
            ref={setNodeRef}
            className={`calendar-cell ${isOver ? 'drop-over' : ''}`}
            style={{ position: 'relative', overflow: 'visible' }}
        >
            {children}
        </div>
    );
};

//Хук для работы с данными календаря
const useCalendarAppointments = (addNotification) => {
    const [appointments, setAppointments] = useState([]);
    const [clients, setClients] = useState([]);
    const [services, setServices] = useState([]);
    const [cars, setCars] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [resources, setResources] = useState([]);
    const [loading, setLoading] = useState(true);
    const [currentDate, setCurrentDate] = useState(new Date());

    const loadData = async (date = currentDate) => {
        setLoading(true);
        try {
            // Визиты запрашиваем только за отображаемый месяц (включительные границы, YYYY-MM-DD)
            const monthStart = new Date(date.getFullYear(), date.getMonth(), 1);
            const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0);
            const pad = (n) => String(n).padStart(2, '0');
            const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
            // Параллельный запрос всех необходимых данных
            const [appointmentsData, clientsData, servicesData, carsData, employeesData, resourcesData] = await Promise.all([
                getVisits({ dateFrom: fmtDate(monthStart), dateTo: fmtDate(monthEnd) }),
                getClients(),
                getServices(),
                getCars(),
                getEmployees(),
                getResources(),
            ]);
            setAppointments(Array.isArray(appointmentsData) ? appointmentsData : appointmentsData?.data || []);
            setClients(Array.isArray(clientsData) ? clientsData : clientsData?.data || []);
            setServices(Array.isArray(servicesData) ? servicesData : servicesData?.data || []);
            setCars(Array.isArray(carsData) ? carsData : carsData?.data || []);
            setEmployees(Array.isArray(employeesData) ? employeesData : employeesData?.data || []);
            setResources(Array.isArray(resourcesData) ? resourcesData : resourcesData?.data || []);
        } catch (e) {
            console.error('LOAD CALENDAR ERROR:', e);
            addNotification('Ошибка загрузки данных', 'danger');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    // Навигация по месяцам: визиты подгружаются за видимый месяц (query-фильтры /visits)
    const changeMonth = (delta) => {
        const d = new Date(currentDate.getFullYear(), currentDate.getMonth() + delta, 1);
        setCurrentDate(d);
        loadData(d);
    };
    const prevMonth = () => changeMonth(-1);
    const nextMonth = () => changeMonth(1);
    const goToday = () => {
        const d = new Date();
        setCurrentDate(d);
        loadData(d);
    };

    // Группировка визитов по дням (мемоизировано, пересчитывается только при изменении appointments)
    const groupedAppointments = useMemo(() => {
        const groups = {};
        appointments.forEach(app => {
            if (!app.dateTime) return;
            const key = getDateKey(app.dateTime);
            if (!key) return;
            if (!groups[key]) groups[key] = [];
            groups[key].push(app);
        });
        // Сортируем визиты внутри каждого дня по времени
        Object.keys(groups).forEach(key => {
            groups[key].sort((a, b) => {
                const dateA = getDateObject(a.dateTime);
                const dateB = getDateObject(b.dateTime);
                return (dateA?.getTime() || 0) - (dateB?.getTime() || 0);
            });
        });
        return groups;
    }, [appointments]);

    // Функции для получения имён
    const getClientName = (id) => clients.find(c => c.id === id)?.name || id || '—';
    const getClientPhone = (id) => clients.find(c => c.id === id)?.phone || '—';
    const getServiceName = (id) => services.find(s => s.id === id)?.name || id || '—';
    const getCarPlate = (id) => cars.find(c => c.id === id)?.plate || id || '—';
    const getEmployeeName = (id) => employees.find(e => e.id === id)?.name || id || '—';
    const getResourceName = (id) => resources.find(b => b.id === id)?.name || id || '—';

    return {
        appointments,
        clients,
        services,
        cars,
        employees,
        resources,
        loading,
        currentDate,
        groupedAppointments,
        getClientName,
        getClientPhone,
        getServiceName,
        getCarPlate,
        getEmployeeName,
        getResourceName,
        loadData,
        prevMonth,
        nextMonth,
        goToday,
        setCurrentDate,
    };
};

// ---- Хук для модалки выбора слота ----
const useSlotPicker = () => {
    const [showSlotPicker, setShowSlotPicker] = useState(false);
    const [slotPickerData, setSlotPickerData] = useState({
        targetDateKey: '',
        freeSlots: [],
        appointmentId: null,
    });

    return { showSlotPicker, setShowSlotPicker, slotPickerData, setSlotPickerData };
};

// ---- Хук для перетаскивания (DnD) ----
const useDragAndDrop = (
    appointments,
    loadData,
    addNotification,
    getFreeSlots,
    updateVisit
) => {
    const [activeId, setActiveId] = useState(null);
    const [slotPickerData, setSlotPickerData] = useState({
        targetDateKey: '',
        freeSlots: [],
        appointmentId: null,
    });
    const [showSlotPicker, setShowSlotPicker] = useState(false);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor)
    );

    const handleDragStart = (event) => {
        setActiveId(event.active.id);
    };

    const handleDragEnd = useCallback(
        async (event) => {
            const { active, over } = event;
            setActiveId(null);
            if (!over) return;

            const appointmentId = active.id;
            const targetDateKey = over.id;

            const appointment = appointments.find((a) => a.id.toString() === appointmentId);
            if (!appointment) return;

            const originalDateKey = getDateKey(appointment.dateTime);
            if (originalDateKey === targetDateKey) return;

            const oldDate = getDateObject(appointment.dateTime);
            if (!oldDate) return;

            const hours = String(oldDate.getHours()).padStart(2, '0');
            const minutes = String(oldDate.getMinutes()).padStart(2, '0');
            const timeStr = `${hours}:${minutes}`;

            const freeSlots = getFreeSlots(targetDateKey, appointment.id);
            const isSlotFree = freeSlots.includes(timeStr);

            if (isSlotFree) {
                const targetDateParts = targetDateKey.split('-').map(Number);
                const newDate = new Date(targetDateParts[0], targetDateParts[1] - 1, targetDateParts[2]);
                newDate.setHours(oldDate.getHours(), oldDate.getMinutes(), 0, 0);

                const year = newDate.getFullYear();
                const month = String(newDate.getMonth() + 1).padStart(2, '0');
                const day = String(newDate.getDate()).padStart(2, '0');
                const hoursStr = String(newDate.getHours()).padStart(2, '0');
                const minutesStr = String(newDate.getMinutes()).padStart(2, '0');
                const newDateTime = `${year}-${month}-${day}T${hoursStr}:${minutesStr}:00`;

                try {
                    await updateVisit(appointment.id, { ...appointment, dateTime: newDateTime });
                    addNotification('Визит перемещён', 'success');
                    await loadData();
                } catch (err) {
                    console.error('DRAG UPDATE ERROR:', err);
                    addNotification('Ошибка перемещения визита', 'danger');
                }
            } else {
                setSlotPickerData({
                    targetDateKey,
                    freeSlots,
                    appointmentId: appointment.id.toString(),
                });
                setShowSlotPicker(true);
            }
        },
        [appointments, loadData, addNotification, updateVisit, getFreeSlots]
    );

    const handleSlotSelect = async (selectedTime) => {
        const { targetDateKey, appointmentId } = slotPickerData;
        if (!targetDateKey || !appointmentId) {
            addNotification('Ошибка: не удалось определить день или визит', 'danger');
            return;
        }

        const appointment = appointments.find((a) => a.id.toString() === appointmentId);
        if (!appointment) {
            addNotification('Визит не найден', 'danger');
            return;
        }

        const oldDate = getDateObject(appointment.dateTime);
        if (!oldDate) return;

        const [hours, minutes] = selectedTime.split(':').map(Number);
        const targetDateParts = targetDateKey.split('-').map(Number);
        const newDate = new Date(targetDateParts[0], targetDateParts[1] - 1, targetDateParts[2]);
        newDate.setHours(hours, minutes, 0, 0);

        const year = newDate.getFullYear();
        const month = String(newDate.getMonth() + 1).padStart(2, '0');
        const day = String(newDate.getDate()).padStart(2, '0');
        const hoursStr = String(newDate.getHours()).padStart(2, '0');
        const minutesStr = String(newDate.getMinutes()).padStart(2, '0');
        const newDateTime = `${year}-${month}-${day}T${hoursStr}:${minutesStr}:00`;

        try {
            await updateVisit(appointment.id, { ...appointment, dateTime: newDateTime });
            addNotification('Визит перемещён на выбранное время', 'success');
            await loadData();
        } catch (err) {
            console.error('SLOT UPDATE ERROR:', err);
            addNotification('Ошибка обновления визита', 'danger');
        } finally {
            setShowSlotPicker(false);
            setSlotPickerData({ targetDateKey: '', freeSlots: [], appointmentId: null });
        }
    };

    return {
        sensors,
        activeId,
        handleDragStart,
        handleDragEnd,
        showSlotPicker,
        setShowSlotPicker,
        slotPickerData,
        handleSlotSelect,
    };
};

// ---- Функции для работы со слотами (зависят от appointments) ----
const useSlots = (appointments) => {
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

    return { getFreeSlots };
};

// ---- Основной компонент ----
const CalendarPage = () => {
    const { addNotification } = useNotification();
    const isMobile = useMediaQuery('(max-width: 768px)');

    const {
        appointments,
        clients,
        services,
        cars,
        employees,
        resources,
        loading,
        currentDate,
        groupedAppointments,
        getClientName,
        getClientPhone,
        getServiceName,
        getCarPlate,
        getEmployeeName,
        getResourceName,
        loadData,
        prevMonth,
        nextMonth,
        goToday,
    } = useCalendarAppointments(addNotification);

    const { getFreeSlots } = useSlots(appointments);

    const {
        sensors,
        activeId,
        handleDragStart,
        handleDragEnd,
        showSlotPicker,
        setShowSlotPicker,
        slotPickerData,
        handleSlotSelect,
    } = useDragAndDrop(appointments, loadData, addNotification, getFreeSlots, updateVisit);

    // Модалка редактирования
    const [showModal, setShowModal] = useState(false);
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
        resourceId: '',
    });

    const handleAppointmentClick = (app) => {
        // При клике на визит открываем модалку с предзаполненными данными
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
            resourceId: app.resourceId || '',
        });
        setShowModal(true);
    };

    // Создание визиты для конкретного дня (через кнопку «+» в ячейке)
    const handleCreateForDay = (year, month, day) => {
        const dateObj = new Date(year, month, day);
        const now = new Date();
        dateObj.setHours(now.getHours(), now.getMinutes(), 0, 0);
        const formattedDate = dateObj.toISOString().slice(0, 16);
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
            resourceId: '',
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
            resourceId: '',
        });
        setShowModal(true);
    };

    // Сохранение (создание или обновление) визиты
    const saveAppointment = async () => {
        // ... проверка пересечений
        const newDateTime = new Date(form.dateTime);
        const targetDateKey = getDateKey(form.dateTime);
        const conflicting = appointments.filter(app =>
            app.id !== editing?.id &&
            getDateKey(app.dateTime) === targetDateKey &&
            Math.abs(new Date(app.dateTime) - newDateTime) < 30 * 60 * 1000
        );

        if (conflicting.length > 0) {
            // Показать предупреждение (через модалку или confirm)
            if (!window.confirm('На это время уже есть визит. Продолжить?')) {
                return;
            }
        }
        try {
            const payload = { ...form, price: Number(form.price) };
            if (editing) {
                await updateVisit(editing.id, payload);
                addNotification('Визит обновлён', 'success');
            } else {
                await createVisit(payload);
                addNotification('Визит создан', 'success');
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
                resourceId: '',
            });
            await loadData();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            addNotification('Ошибка сохранения', 'danger');
        }
    };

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
            cells.push(<div key={`empty-${i}`} className="calendar-cell empty" />);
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
                        {dayAppointments.map(app => (
                            <DraggableAppointment
                                key={app.id}
                                id={app.id.toString()}
                                disabled={isMobile}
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
                    {/* Кнопка «+» для быстрого создания визиты (только на ПК) */}
                    <button
                        className="add-appointment-btn"
                        onClick={() => handleCreateForDay(year, month, day)}
                        title="Добавить визит"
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
                <p className="mt-2">Загрузка визитов...</p>
            </Container>
        );
    }

    const activeAppointment = activeId ? appointments.find(a => a.id.toString() === activeId) : null;

    return (
        <>
            <Container fluid className="py-4">
                {/* Панель управления месяцем и кнопками */}
                <div className="d-flex flex-wrap align-items-center justify-content-between mb-4">
                    <h2>Календарь визитов</h2>
                    <div className="d-flex flex-wrap align-items-center gap-2">
                        {/* Мобильная кнопка «+» */}
                        {isMobile && (
                            <Button className="mobile-add-btn" onClick={handleCreateToday} title="Добавить визит">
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
                    {weekDays.map(day => (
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
                        {/* DragOverlay — показывает копию перетаскиваемой визиты поверх всего */}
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

            {/* Модалка выбора слота */}
            <Modal show={showSlotPicker} onHide={() => setShowSlotPicker(false)}>
                <Modal.Header closeButton>
                    <Modal.Title>Выберите свободное время</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <p className="mb-2 small text-muted">
                        Для <strong>{slotPickerData.targetDateKey}</strong> выберите свободный слот:
                    </p>
                    <div className="d-flex flex-wrap gap-2">
                        {slotPickerData.freeSlots.map(time => (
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

            {/* Модалка редактирования */}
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
                resources={resources}
                onSave={saveAppointment}
                loading={false}
            />
        </>
    );
};

export default CalendarPage;