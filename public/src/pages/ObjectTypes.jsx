import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Button, Spinner, Form, Modal, Badge, Card } from 'react-bootstrap';
import {
    getCustomerObjectTypes,
    createCustomerObjectType,
    addCustomerObjectTypeField,
    updateCustomerObjectTypeField,
} from '../api/api';
import EntityModal from './components/EntityModal';
import { useNotification } from '../components/NotificationProvider';

// --- Константы схемы (§5 контракта customer-objects-api.md) ---

// Все fieldType контракта. FORMULA/COMPUTED вычисляются на сервере —
// в редакторе карточек (CustomerObjects) не показываются, но в схеме допустимы.
const FIELD_TYPES = [
    { value: 'TEXT', label: 'Текст' },
    { value: 'TEXTAREA', label: 'Многострочный текст' },
    { value: 'NUMBER', label: 'Число' },
    { value: 'MONEY', label: 'Деньги' },
    { value: 'BOOLEAN', label: 'Флаг (да/нет)' },
    { value: 'DATE', label: 'Дата' },
    { value: 'DATETIME', label: 'Дата и время' },
    { value: 'SELECT', label: 'Выбор одного варианта' },
    { value: 'MULTISELECT', label: 'Выбор нескольких вариантов' },
    { value: 'PHONE', label: 'Телефон' },
    { value: 'EMAIL', label: 'Email' },
    { value: 'ADDRESS', label: 'Адрес' },
    { value: 'ENTITY_REFERENCE', label: 'Ссылка на объект' },
    { value: 'USER', label: 'Участник' },
    { value: 'FILE', label: 'Файл' },
    { value: 'FORMULA', label: 'Формула (вычисляет сервер)' },
    { value: 'COMPUTED', label: 'Вычисляемое (сервер)' },
];
const FIELD_TYPE_LABELS = Object.fromEntries(FIELD_TYPES.map(ft => [ft.value, ft.label]));

// Типы полей со списком вариантов и числовым defaultValue
const SELECT_LIKE = new Set(['SELECT', 'MULTISELECT']);
const NUMERIC_LIKE = new Set(['NUMBER', 'MONEY', 'ENTITY_REFERENCE', 'USER', 'FILE']);

// Ключ поля: латиница/цифры/_, начинается с буквы (стабилен после создания)
const KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_]*$/;

// options: массив строк ↔ текстовое поле (по одному в строке или через запятую)
const parseOptions = (text) =>
    String(text || '').split(/[\n,]/).map(s => s.trim()).filter(Boolean);

// defaultValue → тип по fieldType контракта
const buildDefaultValue = (fieldType, raw) => {
    if (raw === '' || raw === null || raw === undefined) return null;
    if (fieldType === 'BOOLEAN') return raw === true || raw === 'true';
    if (NUMERIC_LIKE.has(fieldType)) {
        const n = Number(raw);
        return Number.isNaN(n) ? null : n;
    }
    if (fieldType === 'MULTISELECT') return Array.isArray(raw) ? raw : parseOptions(raw);
    return raw;
};

const ObjectTypes = () => {
    const { addNotification } = useNotification();

    // --- Типы ---
    const [types, setTypes] = useState([]);
    const [typeId, setTypeId] = useState('');
    const [loading, setLoading] = useState(true);

    // --- Модалка нового типа (POST /types) ---
    const [showTypeModal, setShowTypeModal] = useState(false);
    const [typeForm, setTypeForm] = useState(null);
    const [savingType, setSavingType] = useState(false);

    // --- Модалка поля (POST /types/{id}/fields, PUT /types/{id}/fields/{fieldId}) ---
    const [showFieldModal, setShowFieldModal] = useState(false);
    const [editingField, setEditingField] = useState(null); // null = новое поле
    const [fieldForm, setFieldForm] = useState(null);
    const [savingField, setSavingField] = useState(false);

    const selectedType = useMemo(
        () => types.find(tp => tp.id === Number(typeId)) || null,
        [types, typeId]
    );
    const sortedFields = useMemo(
        () => [...(selectedType?.fields || [])].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
        [selectedType]
    );

    // preferId — id типа, который выбрать после перезагрузки (например, только что созданный)
    const loadTypes = useCallback(async (preferId) => {
        setLoading(true);
        try {
            const response = await getCustomerObjectTypes();
            const data = Array.isArray(response) ? response : response?.data || [];
            setTypes(data);
            setTypeId(prev => {
                const target = preferId !== undefined ? preferId : prev;
                if (target && data.some(tp => tp.id === Number(target))) return String(target);
                return data.length ? String(data[0].id) : '';
            });
        } catch (e) {
            console.error('LOAD TYPES ERROR:', e);
            addNotification('Не удалось загрузить типы объектов', 'danger');
        } finally {
            setLoading(false);
        }
    }, [addNotification]);

    useEffect(() => {
        loadTypes();
    }, [loadTypes]);

    // ----- Новый тип (POST /types; code [A-Z][A-Z0-9_]*, повтор → 409) -----
    const openTypeModal = () => {
        setTypeForm({ code: '', name: '', nameTemplate: '', sensitive: false });
        setShowTypeModal(true);
    };

    const typeModalFields = [
        {
            key: 'code',
            label: 'Код',
            fieldType: 'text',
            required: true,
            pattern: '^[A-Z][A-Z0-9_]*$',
            errorMessage: 'Заглавные латинские буквы, цифры и _, начинается с буквы',
            placeholder: 'PET',
        },
        { key: 'name', label: 'Название', fieldType: 'text', required: true, placeholder: 'Животное' },
        {
            key: 'nameTemplate',
            label: 'Шаблон названия',
            fieldType: 'text',
            required: false,
            placeholder: '{name} — из ключей полей',
        },
        { key: 'sensitive', label: 'Чувствительные данные', fieldType: 'checkbox', required: false },
    ];

    const saveType = async (formData) => {
        setSavingType(true);
        try {
            const payload = {
                code: formData.code,
                name: formData.name,
                sensitive: Boolean(formData.sensitive),
            };
            if (formData.nameTemplate) payload.nameTemplate = formData.nameTemplate;
            const response = await createCustomerObjectType(payload);
            const created = Array.isArray(response) ? response[0] : (response?.data || response);
            addNotification(`Тип «${formData.name}» создан`, 'success');
            setShowTypeModal(false);
            await loadTypes(created?.id);
        } catch (e) {
            console.error('CREATE TYPE ERROR:', e);
            const status = e?.response?.status;
            const errData = e?.response?.data;
            const msg = typeof errData === 'string' ? errData : errData?.error;
            if (status === 409) addNotification(msg || 'Тип с таким кодом уже существует', 'danger');
            else if (status === 400) addNotification(msg || 'Некорректные данные типа', 'danger');
            else addNotification('Ошибка при создании типа', 'danger');
        } finally {
            setSavingType(false);
        }
    };

    // ----- Поле схемы -----
    const emptyFieldForm = () => ({
        key: '',
        label: '',
        fieldType: 'TEXT',
        required: false,
        indexed: false,
        sensitive: false,
        active: true,
        optionsText: '',
        defaultValue: '',
        displayOrder: 10,
    });

    // следующее displayOrder — за максимальным существующим (шаг 10)
    const nextDisplayOrder = () => {
        const max = sortedFields.reduce((m, f) => Math.max(m, f.displayOrder ?? 0), 0);
        return max + 10;
    };

    const openAddField = () => {
        setEditingField(null);
        setFieldForm({ ...emptyFieldForm(), displayOrder: nextDisplayOrder() });
        setShowFieldModal(true);
    };

    const openEditField = (f) => {
        setEditingField(f);
        setFieldForm({
            key: f.key, // ключ стабилен — не редактируется
            label: f.label || '',
            fieldType: f.fieldType,
            required: Boolean(f.required),
            indexed: Boolean(f.indexed),
            sensitive: Boolean(f.sensitive),
            active: f.active !== false,
            optionsText: (f.options || []).join('\n'),
            defaultValue: f.defaultValue === null || f.defaultValue === undefined
                ? ''
                : (Array.isArray(f.defaultValue) ? f.defaultValue.join(', ') : String(f.defaultValue)),
            displayOrder: f.displayOrder ?? 10,
        });
        setShowFieldModal(true);
    };

    const setField = (patch) => setFieldForm(prev => ({ ...prev, ...patch }));

    const saveField = async (e) => {
        e?.preventDefault?.();
        if (!selectedType || !fieldForm) return;
        // Клиентская валидация
        if (!KEY_PATTERN.test(fieldForm.key)) {
            addNotification('Ключ поля: латиница, цифры и _, начинается с буквы', 'danger');
            return;
        }
        if (!fieldForm.label.trim()) {
            addNotification('Укажите название поля', 'danger');
            return;
        }
        if (SELECT_LIKE.has(fieldForm.fieldType) && parseOptions(fieldForm.optionsText).length === 0) {
            addNotification('Для списка вариантов задайте хотя бы один вариант', 'danger');
            return;
        }
        setSavingField(true);
        try {
            const payload = {
                key: fieldForm.key,
                label: fieldForm.label.trim(),
                fieldType: fieldForm.fieldType,
                required: Boolean(fieldForm.required),
                indexed: Boolean(fieldForm.indexed),
                sensitive: Boolean(fieldForm.sensitive),
                active: fieldForm.active !== false,
                options: SELECT_LIKE.has(fieldForm.fieldType) ? parseOptions(fieldForm.optionsText) : null,
                defaultValue: buildDefaultValue(fieldForm.fieldType, fieldForm.defaultValue),
                validation: null,
                displayOrder: Number(fieldForm.displayOrder) || 10,
            };
            if (editingField) {
                await updateCustomerObjectTypeField(selectedType.id, editingField.id, payload);
                addNotification('Поле обновлено', 'success');
            } else {
                await addCustomerObjectTypeField(selectedType.id, payload);
                addNotification('Поле добавлено в схему', 'success');
            }
            setShowFieldModal(false);
            setEditingField(null);
            await loadTypes(selectedType.id);
        } catch (e) {
            console.error('SAVE FIELD ERROR:', e);
            const status = e?.response?.status;
            const errData = e?.response?.data;
            const msg = typeof errData === 'string' ? errData : errData?.error;
            if (status === 409) addNotification(msg || 'Поле с таким ключом уже существует', 'danger');
            else if (status === 400) addNotification(msg || 'Некорректные данные поля', 'danger');
            else addNotification('Ошибка при сохранении поля', 'danger');
        } finally {
            setSavingField(false);
        }
    };

    // ----- Рендер -----
    if (loading && types.length === 0) {
        return (
            <div className="text-center my-5">
                <Spinner animation="border" variant="primary" />
                <p className="mt-2">Загрузка типов...</p>
            </div>
        );
    }

    return (
        <>
            {/* Панель действий */}
            <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-3">
                <span className="text-muted small">
                    Схема типов определяет поля карточек на странице «Объекты клиента»
                </span>
                <Button onClick={openTypeModal} disabled={savingType}>+ Новый тип</Button>
            </div>

            {types.length === 0 ? (
                <Card className="border rounded-3 shadow-sm">
                    <Card.Body className="text-center py-5">
                        <p className="text-muted mb-3">
                            Типов пока нет. Создайте первый — например, «Автомобиль» или «Животное».
                        </p>
                        <Button onClick={openTypeModal}>+ Создать тип</Button>
                    </Card.Body>
                </Card>
            ) : (
                <>
                    {/* Табы типов: горизонтальная прокрутка на узких экранах */}
                    <div className="d-flex gap-2 flex-nowrap overflow-auto pb-2 mb-3">
                        {types.map(tp => {
                            const active = String(tp.id) === String(typeId);
                            return (
                                <Button
                                    key={tp.id}
                                    variant={active ? 'primary' : 'outline-primary'}
                                    className="rounded-pill text-nowrap d-inline-flex align-items-center gap-2"
                                    onClick={() => setTypeId(String(tp.id))}
                                >
                                    {tp.name}
                                    <Badge
                                        bg={active ? 'light' : 'secondary'}
                                        text={active ? 'dark' : undefined}
                                        pill
                                    >
                                        {tp.fields?.length ?? 0}
                                    </Badge>
                                </Button>
                            );
                        })}
                    </div>

                    {/* Схема выбранного типа */}
                    {selectedType && (
                        <Card className="border rounded-3 shadow-sm">
                            <Card.Body>
                                <div className="d-flex flex-wrap gap-2 align-items-start justify-content-between mb-2">
                                    <div style={{ minWidth: 0 }}>
                                        <div className="d-flex flex-wrap align-items-center gap-2">
                                            <span className="fs-5 fw-semibold">{selectedType.name}</span>
                                            <Badge bg="secondary">{selectedType.code}</Badge>
                                            <Badge bg="light" text="dark">схема v{selectedType.schemaVersion}</Badge>
                                            {selectedType.sensitive && (
                                                <Badge bg="warning" text="dark">чувствительные данные</Badge>
                                            )}
                                            {selectedType.active === false && (
                                                <Badge bg="dark">неактивен</Badge>
                                            )}
                                        </div>
                                        {selectedType.nameTemplate && (
                                            <div className="text-muted small mt-1">
                                                Название карточки: <code>{selectedType.nameTemplate}</code>
                                            </div>
                                        )}
                                    </div>
                                    <Button variant="outline-primary" size="sm" onClick={openAddField}>
                                        + Добавить поле
                                    </Button>
                                </div>

                                <hr />

                                {sortedFields.length === 0 ? (
                                    <p className="text-muted mb-0">
                                        У типа пока нет полей — добавьте первое, и оно появится
                                        в таблице и форме карточек.
                                    </p>
                                ) : (
                                    sortedFields.map(f => (
                                        <div
                                            key={f.id}
                                            className="d-flex flex-wrap align-items-center gap-2 py-2 border-bottom"
                                        >
                                            <div className="flex-grow-1" style={{ minWidth: 0 }}>
                                                <span className="fw-semibold">
                                                    {f.label || f.key}
                                                    {f.required && <span className="text-danger ms-1">*</span>}
                                                </span>
                                                <span className="text-muted small font-monospace ms-2">{f.key}</span>
                                            </div>
                                            <Badge bg="secondary" className="text-nowrap">
                                                {FIELD_TYPE_LABELS[f.fieldType] || f.fieldType}
                                            </Badge>
                                            {f.indexed && (
                                                <Badge bg="info" className="text-nowrap">индексируется</Badge>
                                            )}
                                            {f.sensitive && (
                                                <Badge bg="warning" text="dark" className="text-nowrap">чувствительное</Badge>
                                            )}
                                            {f.active === false && (
                                                <Badge bg="dark" className="text-nowrap">выключено</Badge>
                                            )}
                                            <span className="text-muted small">#{f.displayOrder}</span>
                                            <Button
                                                size="sm"
                                                variant="outline-secondary"
                                                onClick={() => openEditField(f)}
                                                title="Редактировать поле"
                                            >
                                                ✏️
                                            </Button>
                                        </div>
                                    ))
                                )}
                            </Card.Body>
                        </Card>
                    )}
                </>
            )}

            {/* Модалка нового типа */}
            <EntityModal
                show={showTypeModal}
                onHide={() => setShowTypeModal(false)}
                title="Новый тип объекта"
                fields={typeModalFields}
                form={typeForm || {}}
                setForm={setTypeForm}
                onSave={saveType}
                loading={savingType}
            />

            {/* Модалка поля схемы */}
            <Modal show={showFieldModal} onHide={() => setShowFieldModal(false)} centered size="lg">
                <Form onSubmit={saveField}>
                    <Modal.Header closeButton>
                        <Modal.Title>
                            {editingField
                                ? `Поле «${editingField.label || editingField.key}»`
                                : `Новое поле — ${selectedType?.name || ''}`}
                        </Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        {fieldForm && (
                            <>
                                <div className="row g-3">
                                    <div className="col-12 col-md-5">
                                        <Form.Group>
                                            <Form.Label>Ключ <span className="text-danger">*</span></Form.Label>
                                            <Form.Control
                                                value={fieldForm.key}
                                                onChange={e => setField({ key: e.target.value })}
                                                disabled={Boolean(editingField) || savingField}
                                                placeholder="species"
                                                className="font-monospace"
                                                isInvalid={Boolean(fieldForm.key) && !KEY_PATTERN.test(fieldForm.key)}
                                            />
                                            <Form.Control.Feedback type="invalid">
                                                Латиница, цифры и _, начинается с буквы
                                            </Form.Control.Feedback>
                                            <Form.Text className="text-muted">
                                                Стабилен после создания — используется в шаблоне названия
                                            </Form.Text>
                                        </Form.Group>
                                    </div>
                                    <div className="col-12 col-md-7">
                                        <Form.Group>
                                            <Form.Label>Название <span className="text-danger">*</span></Form.Label>
                                            <Form.Control
                                                value={fieldForm.label}
                                                onChange={e => setField({ label: e.target.value })}
                                                disabled={savingField}
                                                placeholder="Вид"
                                            />
                                        </Form.Group>
                                    </div>
                                </div>

                                <Form.Group className="mt-3">
                                    <Form.Label>Тип поля</Form.Label>
                                    <Form.Select
                                        value={fieldForm.fieldType}
                                        onChange={e => setField({ fieldType: e.target.value })}
                                        disabled={savingField}
                                    >
                                        {FIELD_TYPES.map(ft => (
                                            <option key={ft.value} value={ft.value}>{ft.label}</option>
                                        ))}
                                    </Form.Select>
                                </Form.Group>

                                {SELECT_LIKE.has(fieldForm.fieldType) && (
                                    <Form.Group className="mt-3">
                                        <Form.Label>Варианты <span className="text-danger">*</span></Form.Label>
                                        <Form.Control
                                            as="textarea"
                                            rows={3}
                                            value={fieldForm.optionsText}
                                            onChange={e => setField({ optionsText: e.target.value })}
                                            disabled={savingField}
                                            placeholder={'CAT\nDOG\nOTHER'}
                                        />
                                        <Form.Text className="text-muted">
                                            По одному в строке (или через запятую)
                                        </Form.Text>
                                    </Form.Group>
                                )}

                                <Form.Group className="mt-3">
                                    <Form.Label>Значение по умолчанию</Form.Label>
                                    {fieldForm.fieldType === 'BOOLEAN' ? (
                                        <Form.Select
                                            value={fieldForm.defaultValue}
                                            onChange={e => setField({ defaultValue: e.target.value })}
                                            disabled={savingField}
                                        >
                                            <option value="">Не задано</option>
                                            <option value="true">Да</option>
                                            <option value="false">Нет</option>
                                        </Form.Select>
                                    ) : (
                                        <Form.Control
                                            type={NUMERIC_LIKE.has(fieldForm.fieldType) ? 'number' : 'text'}
                                            value={fieldForm.defaultValue}
                                            onChange={e => setField({ defaultValue: e.target.value })}
                                            disabled={savingField}
                                            placeholder={fieldForm.fieldType === 'MULTISELECT' ? 'CAT, DOG' : ''}
                                        />
                                    )}
                                </Form.Group>

                                <div className="d-flex flex-wrap gap-4 mt-3">
                                    <Form.Check
                                        type="switch"
                                        id="ff-required"
                                        label="Обязательное"
                                        checked={fieldForm.required}
                                        onChange={e => setField({ required: e.target.checked })}
                                        disabled={savingField}
                                    />
                                    <Form.Check
                                        type="switch"
                                        id="ff-indexed"
                                        label="Индексируется (фильтры)"
                                        checked={fieldForm.indexed}
                                        onChange={e => setField({ indexed: e.target.checked })}
                                        disabled={savingField}
                                    />
                                    <Form.Check
                                        type="switch"
                                        id="ff-sensitive"
                                        label="Чувствительное"
                                        checked={fieldForm.sensitive}
                                        onChange={e => setField({ sensitive: e.target.checked })}
                                        disabled={savingField}
                                    />
                                </div>
                                <div className="row g-3 align-items-end">
                                    <div className="col-6 col-md-3">
                                        <Form.Group className="mt-3">
                                            <Form.Label>Порядок</Form.Label>
                                            <Form.Control
                                                type="number"
                                                value={fieldForm.displayOrder}
                                                onChange={e => setField({ displayOrder: e.target.value })}
                                                disabled={savingField}
                                            />
                                        </Form.Group>
                                    </div>
                                    <div className="col-6 col-md-9">
                                        <Form.Check
                                            type="switch"
                                            id="ff-active"
                                            label="Поле активно"
                                            checked={fieldForm.active}
                                            onChange={e => setField({ active: e.target.checked })}
                                            disabled={savingField}
                                            className="mt-3"
                                        />
                                        {editingField && !fieldForm.active && (
                                            <Form.Text className="text-danger d-block">
                                                Выключенное поле удаляется из существующих карточек
                                                и поискового индекса
                                            </Form.Text>
                                        )}
                                    </div>
                                </div>
                            </>
                        )}
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" type="button" onClick={() => setShowFieldModal(false)} disabled={savingField}>
                            Отмена
                        </Button>
                        <Button type="submit" disabled={savingField}>
                            {savingField ? 'Сохранение…' : 'Сохранить'}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </>
    );
};

export default ObjectTypes;
