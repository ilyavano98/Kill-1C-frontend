import React, { useState } from 'react';
import { Button, Dropdown, Form } from 'react-bootstrap';
import { GearIcon } from './icons/GearIcon';
import { useConfig } from '../hooks/useConfig';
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

// Компонент перетаскиваемого чипа (только для мобилок)
const SortableChip = ({ id, label, onRemove }) => {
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
        padding: '0.3rem 0.6rem',
        background: 'var(--card, #f0f0f0)',
        border: '1px solid var(--glass-border, #ccc)',
        borderRadius: '20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.5rem',
        width: '100%',
        boxSizing: 'border-box',
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            {...attributes}
            {...listeners}
            className="dnd-chip"
        >
            <span>{label}</span>
            <button
                className="btn btn-sm btn-outline-danger"
                onClick={(e) => {
                    e.stopPropagation();
                    onRemove(id);
                }}
                style={{ lineHeight: 1, padding: '0 4px', flexShrink: 0 }}
            >
                ✕
            </button>
        </div>
    );
};

const TableEditor = ({ tableName, allColumns, children, isMobile }) => {
    const { draft, setDraftValue, saveConfig, localSaveOnly, cancelEdit: cancelEditHook } = useConfig();
    const [isEditing, setIsEditing] = useState(false);
    const [editingAliasKey, setEditingAliasKey] = useState(null);

    const path = `preferences.tables.${tableName}.visibleColumns`;
    const aliasesPath = `preferences.tables.${tableName}.columnAliases`;

    const visibleColumnKeys =
        draft?.preferences?.tables?.[tableName]?.visibleColumns ||
        allColumns.map(c => c.key);

    const aliases =
        draft?.preferences?.tables?.[tableName]?.columnAliases || {};

    const allColumnKeys = allColumns.map(c => c.key);

    // Сенсоры для чипсов (мобилка)
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(TouchSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    // --- Функции управления колонками ---
    const removeColumn = (key) => {
        const newVisible = visibleColumnKeys.filter(k => k !== key);
        setDraftValue(path, newVisible);
    };

    const addColumn = (key) => {
        if (!visibleColumnKeys.includes(key)) {
            setDraftValue(path, [...visibleColumnKeys, key]);
        }
    };

    // Перемещение колонки влево
    const moveColumnLeft = (index) => {
        if (index <= 0) return;
        const newOrder = arrayMove(visibleColumnKeys, index, index - 1);
        setDraftValue(path, newOrder);
    };

    // Перемещение колонки вправо
    const moveColumnRight = (index) => {
        if (index >= visibleColumnKeys.length - 1) return;
        const newOrder = arrayMove(visibleColumnKeys, index, index + 1);
        setDraftValue(path, newOrder);
    };

    // DnD для чипсов (мобилка)
    const handleChipDragEnd = (event) => {
        const { active, over } = event;
        if (active.id !== over.id) {
            const oldIndex = visibleColumnKeys.indexOf(active.id);
            const newIndex = visibleColumnKeys.indexOf(over.id);
            const newOrder = arrayMove(visibleColumnKeys, oldIndex, newIndex);
            setDraftValue(path, newOrder);
        }
    };

    // --- Функции для алиасов ---
    const handleAliasChange = (key, newAlias) => {
        setDraftValue(aliasesPath, { ...aliases, [key]: newAlias });
    };

    const startEditingAlias = (key) => {
        setEditingAliasKey(key);
    };

    const finishEditingAlias = (key, newValue) => {
        if (newValue.trim() === '') {
            const newAliases = { ...aliases };
            delete newAliases[key];
            setDraftValue(aliasesPath, newAliases);
        } else {
            handleAliasChange(key, newValue);
        }
        setEditingAliasKey(null);
    };

    const toggleEdit = () => setIsEditing(prev => !prev);

    const cancelEdit = () => {
        cancelEditHook();
        setIsEditing(false);
        setEditingAliasKey(null);
    };

    const save = () => {
        saveConfig(draft);
        setIsEditing(false);
        setEditingAliasKey(null);
    };

    // --- Формирование колонок с учётом алиасов и стрелок (для ПК) ---
    const processedColumns = visibleColumnKeys
        .map(key => allColumns.find(col => col.key === key))
        .filter(Boolean)
        .map((col, index) => {
            const alias = aliases[col.key] || '';
            const displayLabel = alias || col.label;

            const newCol = {
                ...col,
                label: displayLabel,
            };

            if (isEditing) {
                const isEditingThis = editingAliasKey === col.key;

                // Режим редактирования: крестик и, если ПК, стрелки
                let headerContent;

                if (isMobile) {
                    // Мобильная версия – заголовок с крестиком (как было)
                    headerContent = (
                        <div className="d-flex align-items-center justify-content-between">
                            {isEditingThis ? (
                                <Form.Control
                                    type="text"
                                    size="sm"
                                    defaultValue={alias}
                                    autoFocus
                                    onBlur={(e) => finishEditingAlias(col.key, e.target.value)}
                                    onKeyDown={(e) => {
                                        e.stopPropagation();
                                        if (e.key === 'Enter') {
                                            finishEditingAlias(col.key, e.target.value);
                                        }
                                        if (e.key === 'Escape') {
                                            setEditingAliasKey(null);
                                        }
                                    }}
                                    onClick={(e) => e.stopPropagation()}
                                    style={{ width: '100px', display: 'inline-block' }}
                                />
                            ) : (
                                <span
                                    className="editable-label"
                                    onClick={() => startEditingAlias(col.key)}
                                    style={{ cursor: 'pointer', borderBottom: '1px dashed #aaa' }}
                                    title="Кликните, чтобы изменить название"
                                >
                                    {displayLabel}
                                </span>
                            )}
                            <button
                                className="btn btn-sm btn-outline-danger ms-2"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    removeColumn(col.key);
                                }}
                                style={{ lineHeight: 1, padding: '2px 6px' }}
                            >
                                ✕
                            </button>
                        </div>
                    );
                } else {
                    // ПК версия – добавляем стрелки для перемещения
                    const canMoveLeft = index > 0;
                    const canMoveRight = index < visibleColumnKeys.length - 1;
                    headerContent = (
                        <div className="d-flex align-items-center justify-content-between">
                            <div className="d-flex align-items-center gap-1">
                                {canMoveLeft && (
                                    <button
                                        className="btn btn-sm btn-outline-secondary"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            moveColumnLeft(index);
                                        }}
                                        style={{ padding: '2px 4px' }}
                                        title="Переместить влево"
                                    >
                                        ←
                                    </button>
                                )}
                                {isEditingThis ? (
                                    <Form.Control
                                        type="text"
                                        size="sm"
                                        defaultValue={alias}
                                        autoFocus
                                        onBlur={(e) => finishEditingAlias(col.key, e.target.value)}
                                        onKeyDown={(e) => {
                                            e.stopPropagation();
                                            if (e.key === 'Enter') {
                                                finishEditingAlias(col.key, e.target.value);
                                            }
                                            if (e.key === 'Escape') {
                                                setEditingAliasKey(null);
                                            }
                                        }}
                                        onClick={(e) => e.stopPropagation()}
                                        style={{ width: '100px', display: 'inline-block' }}
                                    />
                                ) : (
                                    <span
                                        className="editable-label"
                                        onClick={() => startEditingAlias(col.key)}
                                        style={{ cursor: 'pointer', borderBottom: '1px dashed #aaa' }}
                                        title="Кликните, чтобы изменить название"
                                    >
                                        {displayLabel}
                                    </span>
                                )}
                                {canMoveRight && (
                                    <button
                                        className="btn btn-sm btn-outline-secondary"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            moveColumnRight(index);
                                        }}
                                        style={{ padding: '2px 4px' }}
                                        title="Переместить вправо"
                                    >
                                        →
                                    </button>
                                )}
                            </div>
                            <button
                                className="btn btn-sm btn-outline-danger ms-2"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    removeColumn(col.key);
                                }}
                                style={{ lineHeight: 1, padding: '2px 6px' }}
                            >
                                ✕
                            </button>
                        </div>
                    );
                }

                newCol.header = headerContent;
            }

            return newCol;
        });

    return (
        <>
            <div className="d-flex justify-content-end mb-2">
                {!isEditing ? (
                    <Button
                        variant="outline-secondary"
                        onClick={toggleEdit}
                        title="Редактировать таблицу"
                        style={{ border: 'none', padding: 0 }}
                    >
                        <GearIcon size={28} color="#6c757d" />
                    </Button>
                ) : (
                    <div>
                        <Button variant="secondary" onClick={cancelEdit} size="sm" className="me-2">
                            Отмена
                        </Button>
                        <Button variant="success" onClick={save} size="sm" className="me-2">
                            Сохранить
                        </Button>
                    </div>
                )}
            </div>

            {isEditing && (
                <div className="mb-3 p-2 border rounded">
                    {isMobile ? (
                        <div className="mb-2">
                            <span className="me-2 d-block mb-1">Порядок колонок (перетащите):</span>
                            <DndContext
                                sensors={sensors}
                                collisionDetection={closestCenter}
                                onDragEnd={handleChipDragEnd}
                            >
                                <SortableContext
                                    items={visibleColumnKeys}
                                    strategy={verticalListSortingStrategy}
                                >
                                    <div className="d-flex flex-column gap-2">
                                        {visibleColumnKeys.map(key => {
                                            const alias = aliases[key] || '';
                                            const label = alias || allColumns.find(c => c.key === key)?.label || key;
                                            return (
                                                <SortableChip
                                                    key={key}
                                                    id={key}
                                                    label={label}
                                                    onRemove={removeColumn}
                                                />
                                            );
                                        })}
                                    </div>
                                </SortableContext>
                            </DndContext>
                        </div>
                    ) : (
                        <div className="mb-2">
                            <span className="me-2">Кликните на название колонки, чтобы изменить его. Используйте стрелки ← → для перемещения колонок.</span>
                        </div>
                    )}

                    <div className="d-flex gap-2 align-items-center mt-2">
                        <span>Добавить колонку:</span>
                        <Dropdown>
                            <Dropdown.Toggle variant="outline-secondary" size="sm">
                                Выбрать
                            </Dropdown.Toggle>
                            <Dropdown.Menu>
                                {allColumnKeys
                                    .filter(key => !visibleColumnKeys.includes(key))
                                    .map(key => (
                                        <Dropdown.Item key={key} onClick={() => addColumn(key)}>
                                            {aliases[key] || allColumns.find(c => c.key === key)?.label || key}
                                        </Dropdown.Item>
                                    ))}
                            </Dropdown.Menu>
                        </Dropdown>
                    </div>
                </div>
            )}

            {children({
                visibleColumns: processedColumns,
                isEditing,
                isMobile,
                onReorder: isEditing && isMobile ? handleChipDragEnd : null,
            })}
        </>
    );
};

export default TableEditor;