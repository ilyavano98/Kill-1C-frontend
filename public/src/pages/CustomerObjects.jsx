import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Spinner, Form, InputGroup } from 'react-bootstrap';
import {
    getClients,
    getEmployees,
    getCustomerObjectTypes,
    getCustomerObjectsPage,
    createCustomerObject,
    updateCustomerObject,
    archiveCustomerObject,
    restoreCustomerObject,
} from '../api/api';
import { DataTable } from './components/DataTable/DataTable';
import TableEditor from '../components/TableEditor';
import EntityModal from './components/EntityModal';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useTerm } from '../hooks/useConfig';
import { useNotification } from '../components/NotificationProvider';

const PAGE_SIZE = 12;

const STATUS_OPTIONS = [
    { value: 'ACTIVE', label: 'Активные' },
    { value: 'INACTIVE', label: 'Неактивные' },
    { value: 'ARCHIVED', label: 'Архивные' },
];
const STATUS_LABELS = { ACTIVE: 'Активен', INACTIVE: 'Неактивен', ARCHIVED: 'В архиве' };

// Типизированный фильтр GET /page (customer-objects-api.md): field/op/value,
// обязателен typeId и индексируемое поле. Операции зависят от fieldType:
// числа и ISO-даты — eq/gt/gte/lt/lte, boolean — eq, текст — eq/contains
const FILTER_OPS = {
    NUMBER: ['eq', 'gt', 'gte', 'lt', 'lte'],
    MONEY: ['eq', 'gt', 'gte', 'lt', 'lte'],
    DATE: ['eq', 'gt', 'gte', 'lt', 'lte'],
    DATETIME: ['eq', 'gt', 'gte', 'lt', 'lte'],
    BOOLEAN: ['eq'],
    TEXT: ['eq', 'contains'],
    TEXTAREA: ['eq', 'contains'],
    ADDRESS: ['eq', 'contains'],
    PHONE: ['eq', 'contains'],
    EMAIL: ['eq', 'contains'],
    SELECT: ['eq', 'contains'],
};
const OP_LABELS = { eq: '=', contains: 'содержит', gt: '>', gte: '≥', lt: '<', lte: '≤' };

// Поля, которые всегда вычисляет сервер: в форму не включаем,
// но обязаны сохранить в payload — PUT у customer-objects это полная замена
const SERVER_COMPUTED = new Set(['FORMULA', 'COMPUTED']);

// fieldType схемы типа (customer-objects-api.md) → fieldType EntityModal
const mapFieldType = (def) => {
    switch (def.fieldType) {
        case 'TEXT':
        case 'ADDRESS':
            return { fieldType: 'text' };
        case 'TEXTAREA':
            return { fieldType: 'textarea' };
        case 'PHONE':
            return { fieldType: 'tel' };
        case 'EMAIL':
            return { fieldType: 'email' };
        case 'NUMBER':
        case 'MONEY':
            return { fieldType: 'number' };
        case 'DATE':
            return { fieldType: 'date' };
        case 'DATETIME':
            return { fieldType: 'datetime' };
        case 'BOOLEAN':
            return { fieldType: 'checkbox' };
        case 'SELECT':
            return { fieldType: 'select', options: (def.options || []).map(o => ({ value: o, label: o })) };
        case 'MULTISELECT':
            return { fieldType: 'selectMultiple', options: (def.options || []).map(o => ({ value: o, label: o })) };
        // v1: ссылки на объект/участника/файл вводятся числовым id
        case 'ENTITY_REFERENCE':
        case 'USER':
        case 'FILE':
            return { fieldType: 'number', placeholder: 'ID' };
        default:
            return null; // FORMULA/COMPUTED — вычисляет сервер
    }
};

const isNumericFieldType = (ft) => ['NUMBER', 'MONEY', 'ENTITY_REFERENCE', 'USER', 'FILE'].includes(ft);

const formatFieldValue = (value) => {
    if (value === null || value === undefined || value === '') return '—';
    if (Array.isArray(value)) return value.join(', ');
    if (typeof value === 'boolean') return value ? 'Да' : 'Нет';
    if (typeof value === 'object') return value.id !== undefined ? String(value.id) : JSON.stringify(value);
    return value;
};

const CustomerObjects = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();
    const t = useTerm();
    const navigate = useNavigate();

    // --- Типы объектов (схема) ---
    const [types, setTypes] = useState([]);
    const [typeId, setTypeId] = useState('');

    // --- Фильтры и серверная пагинация GET /page ---
    const [statusFilter, setStatusFilter] = useState('');
    const [searchInput, setSearchInput] = useState('');
    const [appliedQuery, setAppliedQuery] = useState('');
    // Типизированный фильтр по индексируемому полю: { field, op, value }
    const [fieldFilter, setFieldFilter] = useState({ field: '', op: '', value: '' });
    const [page, setPage] = useState(0);
    const [items, setItems] = useState([]);
    const [totalPages, setTotalPages] = useState(0);
    const [totalElements, setTotalElements] = useState(0);
    const [loading, setLoading] = useState(true);

    // --- Модалка ---
    const [show, setShow] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(null);
    const [saving, setSaving] = useState(false);

    // --- Клиенты (владельцы карточек) ---
    const [clients, setClients] = useState([]);

    const selectedType = useMemo(
        () => types.find(tp => tp.id === Number(typeId)) || null,
        [types, typeId]
    );
    const schemaFields = useMemo(() => selectedType?.fields || [], [selectedType]);

    // --- Списки для селекторов ссылочных полей ---
    // ENTITY_REFERENCE → карточки объектов (первые 200), USER → участники бизнеса (сотрудники)
    const [refObjects, setRefObjects] = useState([]);
    const [employees, setEmployees] = useState([]);
    const needsRefObjects = schemaFields.some(f => f.fieldType === 'ENTITY_REFERENCE');
    const needsEmployees = schemaFields.some(f => f.fieldType === 'USER');

    useEffect(() => {
        if (!needsRefObjects) return;
        let cancelled = false;
        (async () => {
            try {
                const response = await getCustomerObjectsPage({ page: 0, size: 200 });
                if (!cancelled) setRefObjects(response?.data?.content || []);
            } catch (e) {
                console.error('LOAD REF OBJECTS ERROR:', e);
            }
        })();
        return () => { cancelled = true; };
    }, [needsRefObjects]);

    useEffect(() => {
        if (!needsEmployees) return;
        let cancelled = false;
        (async () => {
            try {
                const data = await getEmployees();
                if (!cancelled) setEmployees(Array.isArray(data) ? data : data?.data || []);
            } catch (e) {
                console.error('LOAD EMPLOYEES ERROR:', e);
            }
        })();
        return () => { cancelled = true; };
    }, [needsEmployees]);

    // --- Загрузка клиентов (для select владельцев) ---
    useEffect(() => {
        const loadClients = async () => {
            try {
                const data = await getClients();
                setClients(Array.isArray(data) ? data : data?.data || []);
            } catch (e) {
                console.error('LOAD CLIENTS ERROR:', e);
            }
        };
        loadClients();
    }, []);

    // --- Загрузка типов; первый активный выбирается автоматически ---
    useEffect(() => {
        const loadTypes = async () => {
            try {
                const response = await getCustomerObjectTypes();
                const data = Array.isArray(response) ? response : response?.data || [];
                const active = (data || []).filter(tp => tp.active !== false);
                setTypes(active);
                if (active.length > 0) setTypeId(String(active[0].id));
            } catch (e) {
                console.error('LOAD TYPES ERROR:', e);
                addNotification('Не удалось загрузить типы объектов', 'danger');
            }
        };
        loadTypes();
    }, [addNotification]);

    // --- Загрузка страницы объектов (серверная пагинация) ---
    const loadPage = useCallback(async () => {
        if (!typeId) return;
        setLoading(true);
        try {
            const params = { page, size: PAGE_SIZE, typeId: Number(typeId) };
            if (statusFilter) params.status = statusFilter;
            if (appliedQuery) params.q = appliedQuery;
            if (fieldFilter.field && fieldFilter.op && fieldFilter.value !== '') {
                params.field = fieldFilter.field;
                params.op = fieldFilter.op;
                params.value = fieldFilter.value;
            }
            const response = await getCustomerObjectsPage(params);
            const data = response?.data || {};
            setItems(Array.isArray(data.content) ? data.content : []);
            setTotalPages(data.totalPages || 0);
            setTotalElements(data.totalElements || 0);
        } catch (e) {
            console.error('LOAD PAGE ERROR:', e);
            addNotification('Ошибка загрузки объектов', 'danger');
        } finally {
            setLoading(false);
        }
    }, [typeId, page, statusFilter, appliedQuery, fieldFilter, addNotification]);

    useEffect(() => {
        loadPage();
    }, [loadPage]);

    // Смена фильтра сбрасывает страницу на первую
    const handleTypeChange = (e) => {
        setTypeId(e.target.value);
        setPage(0);
        setFieldFilter({ field: '', op: '', value: '' }); // поля фильтра зависят от типа
    };
    const handleStatusChange = (e) => { setStatusFilter(e.target.value); setPage(0); };
    const handleSearch = (e) => {
        e.preventDefault();
        setAppliedQuery(searchInput.trim());
        setPage(0);
    };

    // ----- Типизированный фильтр по индексируемому полю -----
    const indexedFields = useMemo(
        () => schemaFields.filter(f => f.indexed),
        [schemaFields]
    );
    const filterDef = useMemo(
        () => indexedFields.find(f => f.key === fieldFilter.field) || null,
        [indexedFields, fieldFilter.field]
    );
    const filterOps = filterDef ? (FILTER_OPS[filterDef.fieldType] || ['eq']) : [];

    const handleFilterFieldChange = (e) => {
        const key = e.target.value;
        const def = indexedFields.find(f => f.key === key) || null;
        const ops = def ? (FILTER_OPS[def.fieldType] || ['eq']) : [];
        setFieldFilter({ field: key, op: ops[0] || '', value: '' });
        setPage(0);
    };
    const handleFilterOpChange = (e) => {
        setFieldFilter(f => ({ ...f, op: e.target.value }));
        setPage(0);
    };
    const handleFilterValueChange = (value) => {
        setFieldFilter(f => ({ ...f, value }));
        setPage(0);
    };
    const clearFieldFilter = () => {
        setFieldFilter({ field: '', op: '', value: '' });
        setPage(0);
    };

    // ----- Колонки: строятся из схемы выбранного типа -----
    const allColumns = useMemo(() => {
        const cols = [{ key: 'name', label: 'Название', filterType: 'text' }];
        schemaFields.forEach(def => {
            cols.push({
                key: `field_${def.key}`,
                label: def.label,
                filterType: 'text',
                getDisplayValue: (item) => formatFieldValue(item?.fields?.[def.key]),
            });
        });
        cols.push({
            key: 'owners',
            label: t('client', 'plural'),
            filterType: 'text',
            getDisplayValue: (item) =>
                (item.owners || [])
                    .map(o => clients.find(c => c.id === o.customerId)?.name)
                    .filter(Boolean)
                    .join(', ') || '—',
        });
        cols.push({
            key: 'status',
            label: 'Статус',
            filterType: 'text',
            getDisplayValue: (item) => STATUS_LABELS[item.status] || item.status || '—',
        });
        return cols;
    }, [schemaFields, clients, t]);

    // ----- Поля модалки: строятся из схемы выбранного типа -----
    const modalFields = useMemo(() => {
        if (!selectedType) return [];
        const fields = [
            {
                key: 'name',
                label: 'Название',
                required: false,
                placeholder: selectedType.nameTemplate
                    ? `Не задано — сформируется по шаблону ${selectedType.nameTemplate}`
                    : 'Не задано',
            },
        ];
        schemaFields.forEach(def => {
            let mapped = mapFieldType(def);
            if (!mapped) return; // FORMULA/COMPUTED — вычисляет сервер
            // Селекторы ссылок вместо ввода числового id:
            // ENTITY_REFERENCE → карточка объекта, USER → участник бизнеса (сотрудник).
            // FILE остаётся числовым id — файловый API ещё не построен.
            if (def.fieldType === 'ENTITY_REFERENCE') {
                mapped = {
                    fieldType: 'select',
                    options: [
                        { value: '', label: '— не задано —' },
                        ...refObjects.map(o => ({ value: o.id, label: o.name })),
                    ],
                };
            } else if (def.fieldType === 'USER') {
                mapped = {
                    fieldType: 'select',
                    options: [
                        { value: '', label: '— не задано —' },
                        ...employees.map(emp => ({ value: emp.id, label: emp.name })),
                    ],
                };
            }
            fields.push({ key: def.key, label: def.label, required: def.required, ...mapped });
        });
        fields.push({
            key: 'ownerIds',
            fieldType: 'selectMultiple',
            label: t('client', 'plural'),
            required: false,
            options: clients.map(c => ({ value: c.id, label: c.name })),
        });
        fields.push({
            key: 'status',
            fieldType: 'select',
            label: 'Статус',
            required: false,
            options: [
                { value: 'ACTIVE', label: 'Активен' },
                { value: 'INACTIVE', label: 'Неактивен' },
            ],
        });
        return fields;
    }, [selectedType, schemaFields, clients, refObjects, employees, t]);

    // ----- Форма -----
    const emptyForm = useCallback(() => ({
        name: '',
        status: 'ACTIVE',
        ownerIds: [],
        __preserved: {},   // значения FORMULA/COMPUTED — не редактируются, но уходят в payload
        __otherOwners: [], // владельцы с ролью != OWNER — сохраняются без изменений
        __version: null,   // version карточки для optimistic locking (412/428)
        ...Object.fromEntries(schemaFields.map(def => [
            def.key,
            def.fieldType === 'BOOLEAN' ? false : (def.fieldType === 'MULTISELECT' ? [] : ''),
        ])),
    }), [schemaFields]);

    const openAdd = () => {
        setEditing(null);
        setForm(emptyForm());
        setShow(true);
    };

    const openEdit = (item) => {
        setEditing(item);
        const values = {};
        const preserved = {};
        schemaFields.forEach(def => {
            const raw = item.fields?.[def.key];
            if (SERVER_COMPUTED.has(def.fieldType)) {
                preserved[def.key] = raw;
                return;
            }
            if (def.fieldType === 'BOOLEAN') values[def.key] = Boolean(raw);
            else if (def.fieldType === 'MULTISELECT') values[def.key] = Array.isArray(raw) ? raw : [];
            else if (raw && typeof raw === 'object') values[def.key] = raw.id ?? ''; // ссылка может прийти как {id}
            else values[def.key] = raw ?? '';
        });
        setForm({
            name: item.name || '',
            // редактирование архивной карточки возвращает её в работу
            status: item.status === 'ARCHIVED' ? 'ACTIVE' : (item.status || 'ACTIVE'),
            ownerIds: (item.owners || []).filter(o => o.role === 'OWNER').map(o => o.customerId),
            __preserved: preserved,
            __otherOwners: (item.owners || []).filter(o => o.role !== 'OWNER'),
            __version: item.version,
            ...values,
        });
        setShow(true);
    };

    // ----- Сохранение (POST/PUT; PUT — полная замена с version) -----
    const save = async (formData) => {
        if (!selectedType) return;
        setSaving(true);
        try {
            const fields = { ...(formData.__preserved || {}) };
            schemaFields.forEach(def => {
                if (SERVER_COMPUTED.has(def.fieldType)) return;
                const value = formData[def.key];
                if (def.fieldType === 'BOOLEAN') {
                    fields[def.key] = Boolean(value);
                    return;
                }
                if (value === '' || value === null || value === undefined) return; // пустое необязательное — не отправляем
                fields[def.key] = isNumericFieldType(def.fieldType) ? Number(value) : value;
            });
            const payload = {
                typeId: selectedType.id,
                status: formData.status || 'ACTIVE',
                owners: [
                    ...(formData.ownerIds || []).map(id => ({ customerId: Number(id), role: 'OWNER' })),
                    ...(formData.__otherOwners || []),
                ],
                fields,
            };
            if (formData.name) payload.name = formData.name;
            if (editing) payload.version = formData.__version;

            if (editing) {
                await updateCustomerObject(editing.id, payload);
                addNotification('Объект успешно обновлён', 'success');
            } else {
                await createCustomerObject(payload);
                addNotification('Объект успешно добавлен', 'success');
            }
            setShow(false);
            setEditing(null);
            await loadPage();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            const status = e?.response?.status;
            const errData = e?.response?.data;
            const serverMessage = typeof errData === 'string' ? errData : errData?.error;
            if (status === 412) {
                addNotification('Объект был изменён другим пользователем — обновите список и повторите', 'danger');
            } else if (status === 428) {
                addNotification('Не передана версия объекта — обновите список и повторите', 'danger');
            } else if (status === 400) {
                addNotification(serverMessage || 'Некорректные данные объекта', 'danger');
            } else {
                addNotification('Ошибка при сохранении объекта', 'danger');
            }
        } finally {
            setSaving(false);
        }
    };

    // ----- Архивация (DELETE) / восстановление (POST /restore) -----
    // В архивном виде кнопка действия в таблице работает как «Восстановить»
    const handleDelete = async (id) => {
        const isArchivedView = statusFilter === 'ARCHIVED';
        if (!window.confirm(`Вы действительно хотите ${isArchivedView ? 'восстановить' : 'архивировать'} этот объект?`)) return;
        setLoading(true);
        try {
            if (isArchivedView) {
                await restoreCustomerObject(id);
                addNotification('Объект восстановлен', 'success');
            } else {
                await archiveCustomerObject(id);
                addNotification('Объект перемещён в архив', 'success');
            }
            await loadPage();
        } catch (e) {
            console.error('ARCHIVE/RESTORE ERROR:', e);
            addNotification('Ошибка при выполнении операции', 'danger');
        } finally {
            setLoading(false);
        }
    };

    const addButton = selectedType ? (
        <Button onClick={openAdd}>+ {selectedType.name}</Button>
    ) : null;

    const rangeStart = totalElements === 0 ? 0 : page * PAGE_SIZE + 1;
    const rangeEnd = Math.min((page + 1) * PAGE_SIZE, totalElements);

    return (
        <>
            {/* Фильтры: тип объекта, статус, поиск */}
            <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
                <Form.Select
                    value={typeId}
                    onChange={handleTypeChange}
                    style={{ maxWidth: 220 }}
                    disabled={types.length === 0}
                >
                    {types.length === 0 && <option value="">Нет типов объектов</option>}
                    {types.map(tp => (
                        <option key={tp.id} value={tp.id}>{tp.name}</option>
                    ))}
                </Form.Select>
                <Form.Select
                    value={statusFilter}
                    onChange={handleStatusChange}
                    style={{ maxWidth: 180 }}
                >
                    <option value="">Все статусы</option>
                    {STATUS_OPTIONS.map(o => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                </Form.Select>
                <Form onSubmit={handleSearch} style={{ minWidth: 220 }}>
                    <InputGroup>
                        <Form.Control
                            type="search"
                            placeholder="Поиск по названию..."
                            value={searchInput}
                            onChange={e => setSearchInput(e.target.value)}
                        />
                        <Button type="submit" variant="outline-secondary">Найти</Button>
                    </InputGroup>
                </Form>
                {/* Ссылка на редактор схемы типов (админ) */}
                <Button
                    variant="outline-secondary"
                    onClick={() => navigate('/object-types')}
                    title="Редактор типов объектов"
                >
                    ⚙️ Типы
                </Button>
            </div>

            {/* Типизированный фильтр по индексируемому полю: field/op/value */}
            {indexedFields.length > 0 && (
                <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
                    <small className="text-muted">Фильтр по полю:</small>
                    <Form.Select
                        value={fieldFilter.field}
                        onChange={handleFilterFieldChange}
                        style={{ maxWidth: 200 }}
                    >
                        <option value="">Нет</option>
                        {indexedFields.map(f => (
                            <option key={f.key} value={f.key}>{f.label}</option>
                        ))}
                    </Form.Select>
                    {filterDef && (
                        <>
                            <Form.Select
                                value={fieldFilter.op}
                                onChange={handleFilterOpChange}
                                style={{ maxWidth: 150 }}
                            >
                                {filterOps.map(op => (
                                    <option key={op} value={op}>{OP_LABELS[op] || op}</option>
                                ))}
                            </Form.Select>
                            {filterDef.fieldType === 'BOOLEAN' ? (
                                <Form.Select
                                    value={fieldFilter.value}
                                    onChange={e => handleFilterValueChange(e.target.value)}
                                    style={{ maxWidth: 120 }}
                                >
                                    <option value="">Любое</option>
                                    <option value="true">Да</option>
                                    <option value="false">Нет</option>
                                </Form.Select>
                            ) : filterDef.fieldType === 'SELECT' ? (
                                <Form.Select
                                    value={fieldFilter.value}
                                    onChange={e => handleFilterValueChange(e.target.value)}
                                    style={{ maxWidth: 180 }}
                                >
                                    <option value="">Любое</option>
                                    {(filterDef.options || []).map(o => (
                                        <option key={o} value={o}>{o}</option>
                                    ))}
                                </Form.Select>
                            ) : (
                                <Form.Control
                                    type={
                                        filterDef.fieldType === 'DATE' ? 'date'
                                            : filterDef.fieldType === 'DATETIME' ? 'datetime-local'
                                            : (filterDef.fieldType === 'NUMBER' || filterDef.fieldType === 'MONEY') ? 'number'
                                            : 'text'
                                    }
                                    value={fieldFilter.value}
                                    onChange={e => handleFilterValueChange(e.target.value)}
                                    style={{ maxWidth: 180 }}
                                />
                            )}
                            <Button
                                variant="outline-secondary"
                                size="sm"
                                onClick={clearFieldFilter}
                                title="Сбросить фильтр по полю"
                            >
                                ×
                            </Button>
                        </>
                    )}
                </div>
            )}

            <TableEditor tableName="customerObjects" allColumns={allColumns} isMobile={isMobile}>
                {({ visibleColumns, isEditing, onReorder }) => (
                    <>
                        {loading ? (
                            <div className="text-center my-5">
                                <Spinner animation="border" variant="primary" />
                                <p className="mt-2">Загрузка данных...</p>
                            </div>
                        ) : (
                            <DataTable
                                data={items}
                                columns={visibleColumns}
                                idField="id"
                                itemsPerPage={PAGE_SIZE}
                                addButton={addButton}
                                onEdit={openEdit}
                                onDelete={handleDelete}
                                deleteIcon={statusFilter === 'ARCHIVED' ? '♻️' : '🗑️'}
                                deleteTitle={statusFilter === 'ARCHIVED' ? 'Восстановить' : 'В архив'}
                                hidePagination
                                onReorder={onReorder}
                                isMobile={isMobile}
                                isEditing={isEditing}
                            />
                        )}
                    </>
                )}
            </TableEditor>

            {/* Серверная пагинация GET /page */}
            {totalElements > 0 && (
                <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between mt-2">
                    <span className="text-muted">{rangeStart}–{rangeEnd} из {totalElements}</span>
                    <div className="d-flex gap-2 align-items-center">
                        <Button
                            size="sm"
                            variant="outline-secondary"
                            disabled={page === 0}
                            onClick={() => setPage(p => p - 1)}
                        >
                            Назад
                        </Button>
                        <span>Страница {page + 1} из {Math.max(totalPages, 1)}</span>
                        <Button
                            size="sm"
                            variant="outline-secondary"
                            disabled={page >= totalPages - 1}
                            onClick={() => setPage(p => p + 1)}
                        >
                            Вперёд
                        </Button>
                    </div>
                </div>
            )}

            <EntityModal
                show={show}
                onHide={() => setShow(false)}
                title={editing
                    ? `Редактирование${editing.name ? `: ${editing.name}` : ''}`
                    : `Новый объект${selectedType ? ` (${selectedType.name})` : ''}`}
                fields={modalFields}
                form={form || {}}
                setForm={setForm}
                onSave={save}
                loading={saving}
            />
        </>
    );
};

export default CustomerObjects;
