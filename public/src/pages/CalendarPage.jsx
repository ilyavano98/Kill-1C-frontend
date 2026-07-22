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

// Вспомогательные функции
const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

const formatTime = (dateStr) => {
    if (!dateStr) return '';
    const date = getDateObject(dateStr);
    if (!date || isNaN(date.getTime())) return '';
    return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
};

const getDateKey = (dateStr) => {
    if (!dateStr) return '';
    const date = getDateObject(dateStr);
    if (!date || isNaN(date.getTime())) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const weekDays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

// --- Компонент перетаскиваемой записи (упрощённый, без лишних стилей) ---
const DraggableAppointment = ({ id, children, disabled }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useDraggable({
        id: id.toString(),
        disabled,
    });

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

// --- Компонент ячейки дня (droppable) ---
const DroppableDay = ({ id, children }) => {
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

const CalendarPage = () => {
    const [appointments, setAppointments] = useState([]);
    const [clients, setClients] = useState([]);
    const [services, setServices] = useState([]);
    const [cars, setCars] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [bays, setBays] = useState([]);
    const [loading, setLoading] = useState(true);
    const [currentDate, setCurrentDate] = useState(new Date());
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
        washBayId: '',
    });
    const { addNotification } = useNotification();
    const isMobile = useMediaQuery('(max-width: 768px)');

    // Состояние для модалки выбора слота
    const [showSlotPicker, setShowSlotPicker] = useState(false);
    const [slotPickerData, setSlotPickerData] = useState({ targetDateKey: '', freeSlots: [], appointmentId: null });

    // Состояние для DragOverlay
    const [activeId, setActiveId] = useState(null);

    // Локальные данные о занятых слотах (демо)
    const [busySlots, setBusySlots] = useState({});

    useEffect(() => {
        const today = new Date();
        const year = today.getFullYear();
        const month = today.getMonth();
        const day = today.getDate();

        const generateBusy = () => {
            const busy = {};
            for (let d = -2; d <= 5; d++) {
                const date = new Date(year, month, day + d);
                const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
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

    const getFreeSlots = (dateKey) => {
        const occupied = busySlots[dateKey] || [];
        const allSlots = [];
        for (let hour = 8; hour <= 21; hour++) {
            for (let minute of ['00', '30']) {
                const timeStr = `${String(hour).padStart(2, '0')}:${minute}`;
                allSlots.push(timeStr);
            }
        }
        return allSlots.filter(slot => !occupied.includes(slot));
    };

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor)
    );

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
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

    const prevMonth = () => setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    const nextMonth = () => setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    const goToday = () => setCurrentDate(new Date());

    const groupedAppointments = useMemo(() => {
        const groups = {};
        appointments.forEach(app => {
            if (!app.dateTime) return;
            const key = getDateKey(app.dateTime);
            if (!key) return;
            if (!groups[key]) groups[key] = [];
            groups[key].push(app);
        });
        Object.keys(groups).forEach(key => {
            groups[key].sort((a, b) => {
                const dateA = getDateObject(a.dateTime);
                const dateB = getDateObject(b.dateTime);
                return (dateA?.getTime() || 0) - (dateB?.getTime() || 0);
            });
        });
        return groups;
    }, [appointments]);

    const getClientName = (id) => clients.find(c => c.id === id)?.name || id || '—';
    const getClientPhone = (id) => clients.find(c => c.id === id)?.phone || '—';
    const getServiceName = (id) => services.find(s => s.id === id)?.name || id || '—';
    const getCarPlate = (id) => cars.find(c => c.id === id)?.plate || id || '—';
    const getEmployeeName = (id) => employees.find(e => e.id === id)?.name || id || '—';
    const getBayName = (id) => bays.find(b => b.id === id)?.name || id || '—';

    const handleAppointmentClick = (app) => {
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
            washBayId: '',
        });
        setShowModal(true);
    };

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

    const saveAppointment = async () => {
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
            await loadData();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            addNotification('Ошибка сохранения', 'danger');
        }
    };

    const handleDragStart = (event) => {
        setActiveId(event.active.id);
    };

    const handleDragEnd = useCallback(
        async (event) => {
            const { active, over } = event;
            setActiveId(null);

            if (!over) return;

            const appointmentId = active.id;
            const targetDayKey = over.id;

            const appointment = appointments.find((a) => a.id.toString() === appointmentId);
            if (!appointment) return;

            const oldDate = getDateObject(appointment.dateTime);
            if (!oldDate) return;

            const hours = String(oldDate.getHours()).padStart(2, '0');
            const minutes = String(oldDate.getMinutes()).padStart(2, '0');
            const timeStr = `${hours}:${minutes}`;

            const freeSlots = getFreeSlots(targetDayKey);
            const isSlotFree = freeSlots.includes(timeStr);

            if (isSlotFree) {
                const targetDateParts = targetDayKey.split('-').map(Number);
                const newDate = new Date(targetDateParts[0], targetDateParts[1] - 1, targetDateParts[2]);
                newDate.setHours(oldDate.getHours(), oldDate.getMinutes(), 0, 0);

                const offset = -newDate.getTimezoneOffset();
                const offsetSign = offset >= 0 ? '+' : '-';
                const offsetHours = String(Math.abs(Math.floor(offset / 60))).padStart(2, '0');
                const offsetMinutes = String(Math.abs(offset % 60)).padStart(2, '0');
                const newDateTime = `${newDate.toISOString().slice(0, 19)}${offsetSign}${offsetHours}:${offsetMinutes}`;

                try {
                    await updateAppointment(appointment.id, { ...appointment, dateTime: newDateTime });
                    addNotification('Запись перемещена', 'success');
                    await loadData();
                } catch (err) {
                    console.error('DRAG UPDATE ERROR:', err);
                    addNotification('Ошибка перемещения записи', 'danger');
                }
            } else {
                setSlotPickerData({
                    targetDayKey,
                    freeSlots: freeSlots,
                    appointmentId: appointment.id,
                });
                setShowSlotPicker(true);
            }
        },
        [appointments, addNotification, loadData, updateAppointment, busySlots]
    );

    const handleSlotSelect = async (selectedTime) => {
        const { targetDateKey, appointmentId } = slotPickerData;
        const appointment = appointments.find((a) => a.id.toString() === appointmentId);
        if (!appointment) return;

        const oldDate = getDateObject(appointment.dateTime);
        if (!oldDate) return;

        const [hours, minutes] = selectedTime.split(':').map(Number);
        const targetDateParts = targetDateKey.split('-').map(Number);
        const newDate = new Date(targetDateParts[0], targetDateParts[1] - 1, targetDateParts[2]);
        newDate.setHours(hours, minutes, 0, 0);

        const offset = -newDate.getTimezoneOffset();
        const offsetSign = offset >= 0 ? '+' : '-';
        const offsetHours = String(Math.abs(Math.floor(offset / 60))).padStart(2, '0');
        const offsetMinutes = String(Math.abs(offset % 60)).padStart(2, '0');
        const newDateTime = `${newDate.toISOString().slice(0, 19)}${offsetSign}${offsetHours}:${offsetMinutes}`;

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

    // Получаем перетаскиваемую запись для DragOverlay
    const activeAppointment = activeId ? appointments.find(a => a.id.toString() === activeId) : null;

    const renderCalendar = () => {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        const daysInMonth = getDaysInMonth(year, month);
        const firstDay = getFirstDayOfMonth(year, month);
        const today = new Date();
        const startOffset = firstDay === 0 ? 6 : firstDay - 1;

        const cells = [];
        for (let i = 0; i < startOffset; i++) {
            cells.push(<div key={`empty-${i}`} className="calendar-cell empty"></div>);
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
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
                <div className="d-flex flex-wrap align-items-center justify-content-between mb-4">
                    <h2>Календарь записей</h2>
                    <div className="d-flex flex-wrap align-items-center gap-2">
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

                <div className="calendar-grid">
                    {weekDays.map((day) => (
                        <div key={day} className="calendar-header">
                            {day}
                        </div>
                    ))}
                    <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                    >
                        {renderCalendar()}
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