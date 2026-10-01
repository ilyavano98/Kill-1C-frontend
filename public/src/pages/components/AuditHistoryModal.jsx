import React, { useState, useEffect } from 'react';
import { Modal, Spinner, Badge } from 'react-bootstrap';
import { getAuditHistory } from '../../api/api';
import { formatDateTime } from '../../functions/Functions';

// Ключи события подтверждены примером ответа /api/audit/CAR/1:
// action, fieldName (null — снапшот всей сущности), oldValue/newValue (JSON-строки),
// changedAt, changedBy. pick оставлен как защита от вариаций бэка.
const pick = (event, keys) => {
    for (const k of keys) {
        if (event[k] !== null && event[k] !== undefined) return event[k];
    }
    return undefined;
};

const getAction = (e) => pick(e, ['action', 'eventType', 'operation']);
const getField = (e) => pick(e, ['fieldName', 'field', 'attribute']);
const getOld = (e) => pick(e, ['oldValue', 'old', 'previousValue']);
const getNew = (e) => pick(e, ['newValue', 'new', 'value']);
const getTime = (e) => pick(e, ['changedAt', 'timestamp', 'createdAt']);
const getAuthor = (e) => pick(e, ['changedBy', 'authorLogin', 'author', 'login']);

const ACTION_LABELS = {
    CREATE: 'Создание',
    UPDATE: 'Изменение',
    DELETE: 'Удаление',
    ARCHIVE: 'Архивация',
    RESTORE: 'Восстановление',
};

const ACTION_VARIANTS = {
    CREATE: 'success',
    UPDATE: 'primary',
    DELETE: 'danger',
    ARCHIVE: 'warning',
    RESTORE: 'info',
};

// Русские названия известных полей legacy-сущностей; неизвестные — как есть
const FIELD_LABELS = {
    name: 'Название', phone: 'Телефон', email: 'Эл. почта', preferences: 'Предпочтения',
    plate: 'Госномер', brand: 'Марка', model: 'Модель', year: 'Год', bodyType: 'Кузов',
    clientIds: 'Клиенты', clientId: 'Клиент', carId: 'Автомобиль', serviceId: 'Услуга',
    executorId: 'Исполнитель', resourceId: 'Ресурс', price: 'Цена', status: 'Статус',
    role: 'Роль', startTime: 'Начало', endTime: 'Окончание', notes: 'Заметки',
    active: 'Активен', archivedAt: 'Время архивации', archivedBy: 'Кем заархивировано',
};
const fieldLabel = (k) => FIELD_LABELS[k] || k;

// oldValue/newValue приходят JSON-строками — разворачиваем в объект/массив
const parseMaybeJson = (v) => {
    if (typeof v !== 'string') return v ?? undefined;
    const s = v.trim();
    if ((s.startsWith('{') && s.endsWith('}')) || (s.startsWith('[') && s.endsWith(']'))) {
        try { return JSON.parse(s); } catch { return v; }
    }
    return v;
};

const formatValue = (v) => {
    if (v === null || v === undefined || v === '') return '—';
    if (typeof v === 'boolean') return v ? 'Да' : 'Нет';
    if (Array.isArray(v)) return v.length ? v.join(', ') : '—';
    if (typeof v === 'object') {
        return Object.entries(v).map(([k, val]) => `${k}: ${val ?? '—'}`).join('; ');
    }
    return String(v);
};

// Diff старое→новое. Если значения — снапшоты всей сущности (fieldName === null),
// сравниваем по полям и показываем только изменившееся.
const buildDiff = (oldRaw, newRaw) => {
    const oldV = parseMaybeJson(oldRaw);
    const newV = parseMaybeJson(newRaw);
    const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    if (isObj(newV)) {
        const oldObj = isObj(oldV) ? oldV : {};
        const keys = [...new Set([...Object.keys(oldObj), ...Object.keys(newV)])];
        const diff = keys
            .filter(k => JSON.stringify(oldObj[k] ?? null) !== JSON.stringify(newV[k] ?? null))
            .map(k => ({ key: k, old: oldObj[k] ?? null, new: newV[k] ?? null }));
        if (diff.length > 0) return diff;
    }
    return [{ key: null, old: oldV ?? null, new: newV ?? null }];
};

/**
 * Журнал аудита сущности (только чтение, audit-api.md).
 * Показывается по кнопке «История» в таблице.
 */
export const AuditHistoryModal = ({ show, onHide, entityType, entityId, entityLabel }) => {
    const [events, setEvents] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!show || !entityType || !entityId) return;
        let cancelled = false;
        const load = async () => {
            setLoading(true);
            setError('');
            setEvents(null);
            try {
                const response = await getAuditHistory(entityType, entityId);
                const data = response?.data;
                // список может прийти как массив, так и в обёртке content/events
                const list = Array.isArray(data) ? data : (data?.content || data?.events || []);
                if (!cancelled) setEvents(list);
            } catch (e) {
                console.error('AUDIT HISTORY ERROR:', e);
                if (!cancelled) setError('Не удалось загрузить историю изменений');
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        load();
        return () => { cancelled = true; };
    }, [show, entityType, entityId]);

    return (
        <Modal show={show} onHide={onHide} centered scrollable>
            <Modal.Header closeButton>
                <Modal.Title>
                    История: {entityLabel || entityType} #{entityId}
                </Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {loading ? (
                    <div className="text-center my-4">
                        <Spinner animation="border" variant="primary" />
                        <p className="mt-2 mb-0">Загрузка истории...</p>
                    </div>
                ) : error ? (
                    <p className="text-danger mb-0">{error}</p>
                ) : (events || []).length === 0 ? (
                    <p className="text-muted mb-0">Изменений пока не было</p>
                ) : (
                    <div className="d-flex flex-column gap-3">
                        {(events || []).map((e, idx) => {
                            const action = getAction(e) || 'UPDATE';
                            const field = getField(e);
                            const rows = buildDiff(getOld(e), getNew(e));
                            return (
                                <div key={e.id ?? idx} className="border rounded-3 p-2 shadow-sm">
                                    <div className="d-flex flex-wrap align-items-center gap-2">
                                        <Badge bg={ACTION_VARIANTS[action] || 'secondary'}>
                                            {ACTION_LABELS[action] || action}
                                        </Badge>
                                        {field && <strong>{fieldLabel(field)}</strong>}
                                        <small className="text-muted ms-auto">
                                            {getTime(e) ? formatDateTime(getTime(e)) : ''}
                                        </small>
                                    </div>
                                    <div className="mt-1">
                                        {rows.map((r, i) => (
                                            <div key={i} className="small d-flex flex-wrap gap-1">
                                                {r.key && (
                                                    <span className="text-muted">
                                                        {fieldLabel(r.key)}:
                                                    </span>
                                                )}
                                                {r.old === null || r.old === undefined || r.old === '' ? (
                                                    <span className="text-success">
                                                        {formatValue(r.new)}
                                                    </span>
                                                ) : (
                                                    <>
                                                        <span className="text-danger text-decoration-line-through">
                                                            {formatValue(r.old)}
                                                        </span>
                                                        <span className="text-muted">→</span>
                                                        <span className="text-success">
                                                            {formatValue(r.new)}
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                    {getAuthor(e) && (
                                        <div className="mt-1 small text-muted">
                                            Автор: {getAuthor(e)}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </Modal.Body>
        </Modal>
    );
};

export default AuditHistoryModal;