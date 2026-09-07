import React, { useState } from 'react';
import { Button, Container, Dropdown, Form } from 'react-bootstrap';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    TouchSensor,
} from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useConfig } from '../../hooks/useConfig';

// Доступные иконки
const AVAILABLE_ICONS = [
    'bi-speedometer2',
    'bi-people',
    'bi-car-front',
    'bi-tools',
    'bi-person-badge',
    'bi-calendar-check',
    'bi-clock',
    'bi-building',
    'bi-geo-alt',
    'bi-calendar-week',
    'bi-gear',
    'bi-house',
    'bi-envelope',
    'bi-telephone',
];

// Компонент перетаскиваемого чипа (видимый пункт с редактированием)
const SortableNavItem = ({ id, label, icon, onHide, onEditLabel, onEditIcon, isEditing }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        cursor: 'grab',
        touchAction: 'none',
        padding: '0.5rem 0.75rem',
        background: 'var(--card, #f8f9fa)',
        border: '1px solid var(--glass-border, #dee2e6)',
        borderRadius: '8px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.5rem',
        width: '100%',
        boxSizing: 'border-box',
    };

    // Состояние для инлайн-редактирования названия
    const [isEditingLabel, setIsEditingLabel] = useState(false);
    const [editValue, setEditValue] = useState(label);

    const handleLabelClick = () => {
        if (!isEditing) return;
        setIsEditingLabel(true);
        setEditValue(label);
    };

    const handleLabelSave = () => {
        if (editValue.trim() === '') {
            window.alert('Название не может быть пустым');
            return;
        }
        onEditLabel(id, editValue.trim());
        setIsEditingLabel(false);
    };

    const handleLabelCancel = () => {
        setIsEditingLabel(false);
        setEditValue(label);
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            {...attributes}
            {...listeners}
            className="sortable-nav-item"
        >
            <div className="d-flex align-items-center gap-2" style={{ flex: 1 }}>
                <i className={`bi ${icon}`} style={{ fontSize: '1.2rem', width: '24px' }}></i>
                {isEditing && isEditingLabel ? (
                    <Form.Control
                        type="text"
                        size="sm"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onBlur={handleLabelSave}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleLabelSave();
                            if (e.key === 'Escape') handleLabelCancel();
                        }}
                        autoFocus
                        style={{ width: '150px' }}
                    />
                ) : (
                    <span
                        className="editable-label"
                        onClick={handleLabelClick}
                        style={{
                            cursor: isEditing ? 'pointer' : 'default',
                            borderBottom: isEditing ? '1px dashed #aaa' : 'none',
                        }}
                        title={isEditing ? 'Кликните, чтобы изменить название' : ''}
                    >
                        {label}
                    </span>
                )}
            </div>
            {isEditing && (
                <div className="d-flex align-items-center gap-2">
                    <Dropdown>
                        <Dropdown.Toggle variant="outline-secondary" size="sm">
                            <i className="bi bi-pencil"></i>
                        </Dropdown.Toggle>
                        <Dropdown.Menu>
                            {AVAILABLE_ICONS.map(iconName => (
                                <Dropdown.Item key={iconName} onClick={() => onEditIcon(id, iconName)}>
                                    <i className={`bi ${iconName}`} style={{ marginRight: '8px' }}></i> {iconName}
                                </Dropdown.Item>
                            ))}
                        </Dropdown.Menu>
                    </Dropdown>
                    <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => onHide(id)}
                        style={{ lineHeight: 1, padding: '0 4px' }}
                        title="Скрыть пункт меню"
                    >
                        ✕
                    </button>
                </div>
            )}
        </div>
    );
};

const NavigationEditor = () => {
    const { draft, setDraftValue, saveConfig, cancelEdit: cancelEditHook } = useConfig();
    const [isEditing, setIsEditing] = useState(false);

    const navigationPath = 'preferences.navigation';
    const navItems = draft?.preferences?.navigation || [];

    // Разделяем на видимые и скрытые
    const visibleItems = navItems.filter(item => item.enabled !== false);
    const hiddenItems = navItems.filter(item => item.enabled === false);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(TouchSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    // Перетаскивание (только для видимых)
    const handleDragEnd = (event) => {
        if (!isEditing) return;
        const { active, over } = event;
        if (active.id !== over.id) {
            const oldIndex = visibleItems.findIndex(item => item.id === active.id);
            const newIndex = visibleItems.findIndex(item => item.id === over.id);
            // Переупорядочиваем только видимые пункты, сохраняя остальные на месте
            const newVisibleOrder = arrayMove(
                visibleItems.map(item => item.id),
                oldIndex,
                newIndex
            );
            // Обновляем порядок во всём массиве
            const allIds = navItems.map(item => item.id);
            const newOrder = [];
            // Проходим по всем id в исходном порядке, но для видимых используем новый порядок
            let visibleIndex = 0;
            for (const id of allIds) {
                const isVisible = visibleItems.some(item => item.id === id);
                if (isVisible) {
                    newOrder.push(newVisibleOrder[visibleIndex]);
                    visibleIndex++;
                } else {
                    newOrder.push(id);
                }
            }
            // Сортируем массив согласно newOrder
            const sortedItems = newOrder.map(id => navItems.find(item => item.id === id));
            setDraftValue(navigationPath, sortedItems);
        }
    };

    // Скрыть пункт
    const hideItem = (id) => {
        if (!isEditing) return;
        const updated = navItems.map(item =>
            item.id === id ? { ...item, enabled: false } : item
        );
        setDraftValue(navigationPath, updated);
    };

    // Показать пункт (добавить обратно)
    const showItem = (id) => {
        if (!isEditing) return;
        const updated = navItems.map(item =>
            item.id === id ? { ...item, enabled: true } : item
        );
        setDraftValue(navigationPath, updated);
    };

    // Редактирование названия
    const editLabel = (id, newLabel) => {
        if (!isEditing) return;
        const updated = navItems.map(item =>
            item.id === id ? { ...item, label: newLabel } : item
        );
        setDraftValue(navigationPath, updated);
    };

    // Редактирование иконки
    const editIcon = (id, newIcon) => {
        if (!isEditing) return;
        const updated = navItems.map(item =>
            item.id === id ? { ...item, icon: newIcon } : item
        );
        setDraftValue(navigationPath, updated);
    };

    // Вход в режим редактирования
    const enterEditMode = () => {
        setIsEditing(true);
    };

    // Сохранение
    const handleSave = () => {
        saveConfig(draft);
        setIsEditing(false);
        window.alert('Изменения сохранены');
    };

    // Отмена
    const handleCancel = () => {
        cancelEditHook();
        setIsEditing(false);
    };

    return (
        <Container fluid className="py-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h2>Редактор бокового меню</h2>
                <div>
                    {isEditing ? (
                        <>
                            <Button variant="secondary" onClick={handleCancel} size="sm" className="me-2">
                                Отмена
                            </Button>
                            <Button variant="success" onClick={handleSave} size="sm">
                                Сохранить
                            </Button>
                        </>
                    ) : (
                        <Button variant="primary" onClick={enterEditMode} size="sm">
                            Редактировать
                        </Button>
                    )}
                </div>
            </div>

            {isEditing && (
                <div className="mb-3 p-2 border rounded">
                    <div className="d-flex gap-2 align-items-center">
                        <span>Добавить пункт меню:</span>
                        <Dropdown>
                            <Dropdown.Toggle variant="outline-secondary" size="sm">
                                Выбрать
                            </Dropdown.Toggle>
                            <Dropdown.Menu>
                                {hiddenItems.map(item => (
                                    <Dropdown.Item key={item.id} onClick={() => showItem(item.id)}>
                                        <i className={`bi ${item.icon}`} style={{ marginRight: '8px' }}></i> {item.label}
                                    </Dropdown.Item>
                                ))}
                                {hiddenItems.length === 0 && (
                                    <Dropdown.Item disabled>Нет скрытых пунктов</Dropdown.Item>
                                )}
                            </Dropdown.Menu>
                        </Dropdown>
                    </div>
                </div>
            )}

            <div className="border rounded p-3">
                <h5>Активные пункты меню</h5>
                {visibleItems.length === 0 ? (
                    <p className="text-muted">Нет активных пунктов меню</p>
                ) : (
                    <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={handleDragEnd}
                    >
                        <SortableContext
                            items={visibleItems.map(item => item.id)}
                            strategy={verticalListSortingStrategy}
                        >
                            <div className="d-flex flex-column gap-2">
                                {visibleItems.map(item => (
                                    <SortableNavItem
                                        key={item.id}
                                        id={item.id}
                                        label={item.label}
                                        icon={item.icon}
                                        isEditing={isEditing}
                                        onHide={hideItem}
                                        onEditLabel={editLabel}
                                        onEditIcon={editIcon}
                                    />
                                ))}
                            </div>
                        </SortableContext>
                    </DndContext>
                )}
            </div>
        </Container>
    );
};

export default NavigationEditor;