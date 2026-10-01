import React, { useState, useEffect, useCallback } from 'react';
import { Button, Form, Badge } from 'react-bootstrap';
import { getDiscrepancies, resolveDiscrepancy } from '../../api/api';
import { DataTable } from '../components/DataTable/DataTable';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import './Purchasing.css';

const DISCREPANCY_TYPE_MAP = {
    OVERAGE: { bg: 'info', label: 'Перепоставка' },
    PRICE_VARIANCE: { bg: 'warning', label: 'Отклонение цены' },
};

const DISCREPANCY_STATUS_MAP = {
    OPEN: { bg: 'warning', label: 'Открыто' },
    RESOLVED: { bg: 'success', label: 'Решено' },
    CANCELLED: { bg: 'dark', label: 'Отменено' },
};

const Discrepancies = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();

    const [discrepancies, setDiscrepancies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (statusFilter) params.status = statusFilter;
            const res = await getDiscrepancies(params);
            setDiscrepancies(Array.isArray(res) ? res : res?.data || []);
        } catch (e) {
            console.error('LOAD DISCREPANCIES ERROR:', e);
            addNotification('Ошибка загрузки расхождений', 'danger');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, addNotification]);

    useEffect(() => {
        load();
    }, [load]);

    const handleResolve = async (id) => {
        const comment = window.prompt(
            'Комментарий к решению (например: поставщик выставит корректировочный УПД):',
            ''
        );
        if (comment === null) return;
        try {
            await resolveDiscrepancy(id, {
                status: 'RESOLVED',
                comment: comment || '',
            });
            addNotification('Расхождение решено', 'success');
            await load();
        } catch (e) {
            console.error('RESOLVE ERROR:', e);
            addNotification('Ошибка решения', 'danger');
        }
    };

    const columns = [
        { key: 'id', label: 'ID' },
        {
            key: 'type',
            label: 'Тип',
            getDisplayValue: (d) => {
                const t = DISCREPANCY_TYPE_MAP[d.type] || {
                    bg: 'secondary',
                    label: d.type,
                };
                return <Badge bg={t.bg}>{t.label}</Badge>;
            },
        },
        {
            key: 'status',
            label: 'Статус',
            getDisplayValue: (d) => {
                const s = DISCREPANCY_STATUS_MAP[d.status] || {
                    bg: 'secondary',
                    label: d.status,
                };
                return <Badge bg={s.bg}>{s.label}</Badge>;
            },
        },
        {
            key: 'expectedValue',
            label: 'Ожидалось',
            format: (v) => (v != null ? Number(v).toFixed(2) : '—'),
        },
        {
            key: 'actualValue',
            label: 'Факт',
            format: (v) => (v != null ? Number(v).toFixed(2) : '—'),
        },
        { key: 'comment', label: 'Комментарий' },
        {
            key: 'createdAt',
            label: 'Создано',
            format: (val) => (val ? new Date(val).toLocaleString('ru-RU') : '—'),
        },
        {
            key: 'actions',
            label: 'Действия',
            getDisplayValue: (d) =>
                d.status === 'OPEN' ? (
                    <Button
                        size="sm"
                        variant="outline-success"
                        onClick={(e) => {
                            e.stopPropagation();
                            handleResolve(d.id);
                        }}
                    >
                        Решить
                    </Button>
                ) : null,
        },
    ];

    return (
        <div className="purchasing-page">
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <h2>Расхождения</h2>
                <Form.Select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    style={{ width: '200px' }}
                >
                    <option value="">Все статусы</option>
                    <option value="OPEN">Открытые</option>
                    <option value="RESOLVED">Решённые</option>
                </Form.Select>
            </div>

            <DataTable
                data={discrepancies}
                columns={columns}
                idField="id"
                itemsPerPage={12}
                addButton={null}
                onEdit={null}
                onDelete={null}
                isMobile={isMobile}
                customFilters={{}}
            />
        </div>
    );
};

export default Discrepancies;