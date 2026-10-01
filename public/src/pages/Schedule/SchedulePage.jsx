import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Container, Button, Spinner } from 'react-bootstrap';
import {
    getVisits,
    getEmployees,
    getResources,
    getServices,
    getClients,
    getCars,
    updateVisit,
} from '../../api/api';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useTerm } from '../../hooks/useConfig';
import { getDateObject } from '../../functions/Functions';
import { AppointmentModal } from '../../modals/AppointmentModal';

import {
    DndContext,
    PointerSensor,
    TouchSensor,
    KeyboardSensor,
    useSensor,
    useSensors,
    useDraggable,
    useDroppable,
    DragOverlay,
    closestCenter,
} from '@dnd-kit/core';
import './SchedulePage.css';
import SelectSearch from "../../components/SelectSearch/SelectSearch";

// ============ НАСТРОЙКИ ============
const START_HOUR = 9;
const END_HOUR = 20;
const SLOT_MINUTES = 30;
const SLOT_HEIGHT = 44;
const DEFAULT_DURATION = 30;

// Локальная карта длительностей услуг (минут). Пока — заглушка.
// Когда на бэке появится поле `durationMinutes` у услуги — заменим это на данные из API.
const LOCAL_SERVICE_DURATIONS = {
    // Пример: ID услуги → минуты
     1: 30,
     2: 45,
     3: 60,
     4: 90,
};

const getServiceDuration = (serviceId) => {
    return LOCAL_SERVICE_DURATIONS[serviceId] || DEFAULT_DURATION;
};

// ============ УТИЛИТЫ ============
const generateTimeSlots = () => {
    const slots = [];
    for (let h = START_HOUR; h < END_HOUR; h++) {
        for (let m = 0; m < 60; m += SLOT_MINUTES) {
            slots.push({
                hour: h,
                minute: m,
                label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
            });
        }
    }
    return slots;
};

const formatDateKey = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const formatDateTitle = (date) =>
    date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' });

// ============ DnD-КОМПОНЕНТЫ ============
const DraggableEvent = ({ id, style, onClick, children, disabled }) => {
    const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
        id,
        disabled,
    });

    const dragStyle = {
        ...style,
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        opacity: isDragging ? 0.35 : 1,
        cursor: disabled ? 'pointer' : 'grab',
        zIndex: isDragging ? 1000 : style.zIndex || 1,
    };

    const handleClick = () => {
        if (isDragging) return;
        onClick?.();
    };

    return (
        <div
            ref={setNodeRef}
            style={dragStyle}
            {...attributes}
            {...listeners}
            onClick={handleClick}
            className={style.className}
            title={style.title}
        >
            {children}
        </div>
    );
};

const DroppableColumn = ({ id, children, className, style }) => {
    const { setNodeRef, isOver } = useDroppable({ id });
    return (
        <div
            ref={setNodeRef}
            className={`${className} ${isOver ? 'drop-over' : ''}`}
            style={style}
        >
            {children}
        </div>
    );
};

// ============ ОСНОВНОЙ КОМПОНЕНТ ============
const SchedulePage = () => {
    const { addNotification } = useNotification();
    const isMobile = useMediaQuery('(max-width: 768px)');

    const [selectedDate, setSelectedDate] = useState(new Date());
    const t = useTerm();
    const [viewMode, setViewMode] = useState('employees');

    const [appointments, setAppointments] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [resources, setResources] = useState([]);
    const [services, setServices] = useState([]);
    const [clients, setClients] = useState([]);
    const [cars, setCars] = useState([]);
    const [loading, setLoading] = useState(true);

    // Фильтры (пустой массив = показать всех)
    const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);
    const [selectedResourceIds, setSelectedResourceIds] = useState([]);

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

    // Активный DnD элемент
    const [activeDrag, setActiveDrag] = useState(null);

    const timeSlots = useMemo(() => generateTimeSlots(), []);

    // ---------- ЗАГРУЗКА СПРАВОЧНИКОВ ----------
    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const [empRes, baysRes, servicesRes, clientsRes, carsRes] = await Promise.all([
                    getEmployees(),
                    getResources(),
                    getServices(),
                    getClients(),
                    getCars(),
                ]);
                setEmployees(Array.isArray(empRes) ? empRes : empRes?.data || []);
                setResources(Array.isArray(baysRes) ? baysRes : baysRes?.data || []);
                setServices(Array.isArray(servicesRes) ? servicesRes : servicesRes?.data || []);
                setClients(Array.isArray(clientsRes) ? clientsRes : clientsRes?.data || []);
                setCars(Array.isArray(carsRes) ? carsRes : carsRes?.data || []);
            } catch (e) {
                console.error('SCHEDULE LOAD ERROR:', e);
                addNotification('Ошибка загрузки справочников', 'danger');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [addNotification]);

    // ---------- ЗАГРУЗКА ВИЗИТОВ ----------
    // Запрашиваем только визиты выбранного дня (включительные границы, YYYY-MM-DD)
    const loadAppointments = useCallback(async (date = selectedDate) => {
        try {
            const dateKey = formatDateKey(date);
            const res = await getVisits({ dateFrom: dateKey, dateTo: dateKey });
            setAppointments(Array.isArray(res) ? res : res?.data || []);
        } catch (e) {
            console.error('LOAD APPOINTMENTS ERROR:', e);
            addNotification('Ошибка загрузки визитов', 'danger');
        }
    }, [addNotification, selectedDate]);

    useEffect(() => {
        loadAppointments();
    }, [loadAppointments]);

    // ---------- ВИЗИТЫ НА ВЫБРАННУЮ ДАТУ ----------
    const dayAppointments = useMemo(() => {
        const dateKey = formatDateKey(selectedDate);
        return appointments.filter((a) => {
            if (!a.dateTime) return false;
            const d = getDateObject(a.dateTime);
            if (!d) return false;
            return formatDateKey(d) === dateKey;
        });
    }, [appointments, selectedDate]);

    // ---------- КОЛОНКИ С УЧЁТОМ ФИЛЬТРА ----------
    const columns = useMemo(() => {
        if (viewMode === 'employees') {
            const list =
                selectedEmployeeIds.length > 0
                    ? employees.filter((e) => selectedEmployeeIds.includes(e.id))
                    : employees;
            return list.map((e) => ({
                id: e.id,
                type: 'employee',
                label: e.name || `Сотрудник #${e.id}`,
                subtitle: e.role || '',
            }));
        }
        const list =
            selectedResourceIds.length > 0
                ? resources.filter((b) => selectedResourceIds.includes(b.id))
                : resources;
        return list.map((b) => ({
            id: b.id,
            type: 'resource',
            label: b.name || `${t('resource')} #${b.id}`,
            subtitle: '',
        }));
    }, [viewMode, employees, resources, selectedEmployeeIds, selectedResourceIds]);

    // ---------- НАВИГАЦИЯ ----------
    const prevDay = () =>
        setSelectedDate((prev) => {
            const d = new Date(prev);
            d.setDate(d.getDate() - 1);
            return d;
        });
    const nextDay = () =>
        setSelectedDate((prev) => {
            const d = new Date(prev);
            d.setDate(d.getDate() + 1);
            return d;
        });
    const goToday = () => setSelectedDate(new Date());

    // ---------- ПОЗИЦИЯ И ВЫСОТА БЛОКА ----------
    const getEventStyle = useCallback(
        (appointment) => {
            const dt = getDateObject(appointment.dateTime);
            if (!dt) return { hidden: true };

            const startMinutes = dt.getHours() * 60 + dt.getMinutes();
            const gridStart = START_HOUR * 60;
            const gridEnd = END_HOUR * 60;

            if (startMinutes < gridStart || startMinutes >= gridEnd) return { hidden: true };

            const top = ((startMinutes - gridStart) / SLOT_MINUTES) * SLOT_HEIGHT;
            const duration = getServiceDuration(appointment.serviceId);
            const height = Math.max((duration / SLOT_MINUTES) * SLOT_HEIGHT - 2, 20);

            return { top, height, hidden: false };
        },
        []
    );

    const getServiceName = useCallback(
        (id) => services.find((s) => s.id === id)?.name || '',
        [services]
    );
    const getClientName = useCallback(
        (id) => clients.find((c) => c.id === id)?.name || '',
        [clients]
    );

    const getColumnAppointments = (column) =>
        dayAppointments.filter((a) =>
            column.type === 'employee' ? a.employeeId === column.id : a.resourceId === column.id
        );

    // ---------- DnD ----------
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
        useSensor(KeyboardSensor)
    );

    const handleDragStart = (event) => {
        const appointmentId = Number(String(event.active.id).replace('apt-', ''));
        const appointment = dayAppointments.find((a) => a.id === appointmentId);
        setActiveDrag(appointment || null);
    };

    const handleDragEnd = async (event) => {
        const { active, over } = event;
        setActiveDrag(null);
        if (!over) return;

        const appointmentId = Number(String(active.id).replace('apt-', ''));
        const appointment = appointments.find((a) => a.id === appointmentId);
        if (!appointment) return;

        const overId = String(over.id);
        if (!overId.startsWith('col-')) return;

        // col-employee-3 или col-resource-5
        const parts = overId.split('-');
        const targetType = parts[1]; // 'employee' | 'resource'
        const targetId = Number(parts[2]);
        if (!targetType || !targetId) return;

        // Нельзя перетаскивать между разными типами
        if (targetType !== viewMode) {
            addNotification('Нельзя перемещать между разными режимами', 'warning');
            return;
        }

        const currentField = targetType === 'employee' ? 'employeeId' : 'resourceId';
        if (appointment[currentField] === targetId) return; // ничего не изменилось

        // Отправляем обновление
        try {
            const payload = { ...appointment, [currentField]: targetId };
            await updateVisit(appointment.id, payload);
            // Оптимистично обновляем локально
            setAppointments((prev) =>
                prev.map((a) => (a.id === appointment.id ? { ...a, [currentField]: targetId } : a))
            );
            addNotification('Визит перемещён', 'success');
        } catch (e) {
            console.error('DRAG UPDATE ERROR:', e);
            addNotification('Ошибка перемещения визита', 'danger');
            await loadAppointments();
        }
    };

    // ---------- КЛИК → МОДАЛКА ----------
    const handleEventClick = (appointment) => {
        setEditing(appointment);
        setForm({
            dateTime: appointment.dateTime || '',
            clientId: appointment.clientId || '',
            carId: appointment.carId || '',
            serviceId: appointment.serviceId || '',
            employeeId: appointment.employeeId || '',
            status: appointment.status || 'pending',
            price: appointment.price || '',
            comment: appointment.comment || '',
            resourceId: appointment.resourceId || '',
        });
        setShowModal(true);
    };

    const handleModalSave = async (payload) => {
        if (!editing) return;
        try {
            await updateVisit(editing.id, { ...payload, price: Number(payload.price) });
            addNotification('Визит обновлён', 'success');
            setShowModal(false);
            setEditing(null);
            await loadAppointments();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            addNotification('Ошибка сохранения', 'danger');
        }
    };

    // ---------- ОПЦИИ ДЛЯ ФИЛЬТРА ----------
    const employeeFilterOptions = employees.map((e) => ({ value: e.id, label: e.name }));
    const resourceFilterOptions = resources.map((b) => ({ value: b.id, label: b.name }));

    if (loading) {
        return (
            <Container className="text-center my-5">
                <Spinner animation="border" variant="primary" />
                <p className="mt-2">Загрузка расписания...</p>
            </Container>
        );
    }

    return (
        <Container fluid className="schedule-page py-3">
            {/* Тулбар */}
            <div className="schedule-toolbar">
                <div className="schedule-toolbar-left">
                    <Button variant="outline-secondary" size="sm" onClick={prevDay} title="Предыдущий день">
                        <i className="bi bi-chevron-left"></i>
                    </Button>
                    <div className="schedule-date-title">{formatDateTitle(selectedDate)}</div>
                    <Button variant="outline-secondary" size="sm" onClick={nextDay} title="Следующий день">
                        <i className="bi bi-chevron-right"></i>
                    </Button>
                    <Button variant="outline-secondary" size="sm" className="ms-2" onClick={goToday}>
                        Сегодня
                    </Button>
                </div>

                <div className="schedule-toolbar-center">
                    <div className="schedule-view-switch">
                        <Button
                            size="sm"
                            variant={viewMode === 'employees' ? 'primary' : 'outline-secondary'}
                            onClick={() => setViewMode('employees')}
                        >
                            <i className="bi bi-people me-1"></i> Сотрудники
                        </Button>
                        <Button
                            size="sm"
                            variant={viewMode === 'resources' ? 'primary' : 'outline-secondary'}
                            onClick={() => setViewMode('resources')}
                        >
                            <i className="bi bi-geo-alt me-1"></i> {t('resource', 'plural')}
                        </Button>
                    </div>
                </div>

                <div className="schedule-toolbar-right">
                    <div style={{ minWidth: 220 }}>
                        {viewMode === 'employees' ? (
                            <SelectSearch
                                isMulti
                                options={employeeFilterOptions}
                                value={selectedEmployeeIds}
                                onChange={(vals) => setSelectedEmployeeIds(vals || [])}
                                placeholder="Фильтр: все сотрудники"
                                isClearable
                            />
                        ) : (
                            <SelectSearch
                                isMulti
                                options={resourceFilterOptions}
                                value={selectedResourceIds}
                                onChange={(vals) => setSelectedResourceIds(vals || [])}
                                placeholder={`Фильтр: все ${t('resource', 'plural').toLowerCase()}`}
                                isClearable
                            />
                        )}
                    </div>
                </div>
            </div>

            {/* Сетка */}
            {columns.length === 0 ? (
                <div className="schedule-empty">
                    <p className="text-muted">
                        {viewMode === 'employees'
                            ? 'Нет доступных сотрудников.'
                            : `Нет доступных ${t('resource', 'plural').toLowerCase()}.`}
                    </p>
                </div>
            ) : (
                <div className="schedule-wrapper">
                    <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                        onDragCancel={() => setActiveDrag(null)}
                    >
                        <div
                            className="schedule-grid"
                            style={{ gridTemplateColumns: `80px repeat(${columns.length}, minmax(180px, 1fr))` }}
                        >
                            {/* Угол */}
                            <div className="schedule-corner"></div>

                            {/* Заголовки */}
                            {columns.map((col) => (
                                <div key={`h-${col.type}-${col.id}`} className="schedule-header-cell">
                                    <div className="schedule-header-avatar">
                                        {col.type === 'employee' ? (
                                            <i className="bi bi-person-circle"></i>
                                        ) : (
                                            <i className="bi bi-geo-alt"></i>
                                        )}
                                    </div>
                                    <div className="schedule-header-info">
                                        <div className="schedule-header-name">{col.label}</div>
                                        {col.subtitle && (
                                            <div className="schedule-header-subtitle">{col.subtitle}</div>
                                        )}
                                    </div>
                                </div>
                            ))}

                            {/* Колонка времени */}
                            <div className="schedule-time-column">
                                {timeSlots.map((slot, idx) => (
                                    <div key={idx} className="schedule-time-cell" style={{ height: SLOT_HEIGHT }}>
                                        {slot.minute === 0 ? slot.label : ''}
                                    </div>
                                ))}
                            </div>

                            {/* Колонки событий */}
                            {columns.map((col) => {
                                const colAppointments = getColumnAppointments(col);
                                return (
                                    <DroppableColumn
                                        key={`col-${col.type}-${col.id}`}
                                        id={`col-${col.type}-${col.id}`}
                                        className="schedule-events-column"
                                        style={{ height: timeSlots.length * SLOT_HEIGHT }}
                                    >
                                        {timeSlots.map((_, idx) => (
                                            <div
                                                key={idx}
                                                className={`schedule-slot-line ${idx % 2 === 0 ? 'even' : 'odd'}`}
                                                style={{ height: SLOT_HEIGHT }}
                                            />
                                        ))}

                                        {colAppointments.map((appointment) => {
                                            const styleData = getEventStyle(appointment);
                                            if (styleData.hidden) return null;
                                            const dt = getDateObject(appointment.dateTime);
                                            const timeLabel = dt
                                                ? dt.toLocaleTimeString('ru-RU', {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                })
                                                : '';
                                            const serviceName = getServiceName(appointment.serviceId) || 'Визит';
                                            const clientName = getClientName(appointment.clientId);

                                            return (
                                                <DraggableEvent
                                                    key={appointment.id}
                                                    id={`apt-${appointment.id}`}
                                                    onClick={() => handleEventClick(appointment)}
                                                    style={{
                                                        position: 'absolute',
                                                        top: styleData.top,
                                                        height: styleData.height,
                                                        left: 4,
                                                        right: 4,
                                                        className: `schedule-event status-${appointment.status || 'pending'}`,
                                                        title: `${timeLabel} — ${serviceName}${
                                                            clientName ? ' — ' + clientName : ''
                                                        }`,
                                                    }}
                                                >
                                                    <div className="schedule-event-time">{timeLabel}</div>
                                                    <div className="schedule-event-title">{serviceName}</div>
                                                    {clientName && styleData.height > 40 && (
                                                        <div className="schedule-event-client">{clientName}</div>
                                                    )}
                                                </DraggableEvent>
                                            );
                                        })}
                                    </DroppableColumn>
                                );
                            })}
                        </div>

                        {/* DragOverlay — превью перетаскиваемого блока */}
                        <DragOverlay>
                            {activeDrag ? (
                                <div
                                    className={`schedule-event status-${activeDrag.status || 'pending'} drag-preview`}
                                    style={{ width: 160, padding: '6px 8px' }}
                                >
                                    <div className="schedule-event-time">
                                        {getDateObject(activeDrag.dateTime)?.toLocaleTimeString('ru-RU', {
                                            hour: '2-digit',
                                            minute: '2-digit',
                                        }) || ''}
                                    </div>
                                    <div className="schedule-event-title">
                                        {getServiceName(activeDrag.serviceId) || 'Визит'}
                                    </div>
                                </div>
                            ) : null}
                        </DragOverlay>
                    </DndContext>

                    {dayAppointments.length === 0 && (
                        <div className="schedule-empty-overlay">
              <span className="text-muted">
                График работы на {formatDateTitle(selectedDate)} не заполнен.
                <br />
                <small>Добавьте визит в календарь.</small>
              </span>
                        </div>
                    )}
                </div>
            )}

            {/* Модалка редактирования */}
            <AppointmentModal
                show={showModal}
                onHide={() => {
                    setShowModal(false);
                    setEditing(null);
                }}
                editing={editing}
                form={form}
                setForm={setForm}
                clients={clients}
                cars={cars}
                services={services}
                employees={employees}
                resources={resources}
                onSave={handleModalSave}
                loading={false}
            />
        </Container>
    );
};

export default SchedulePage;