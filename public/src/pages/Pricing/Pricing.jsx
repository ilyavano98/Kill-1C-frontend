import React, { useState, useEffect } from 'react';
import { Button, Badge } from 'react-bootstrap';
import {
    getPricingDocuments,
    createPricingDocument,
    updatePricingDocument,
    deletePricingDocument,
    postPricingDocument,
    cancelPricingDocument,
    getPriceTypes,
    getServices,
    getCatalogItems,
    getUnits,
    getPricingCategories,
} from '../../api/api';
import { DataTable } from '../components/DataTable/DataTable';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import PricingModal from './PricingModal';
import './Pricing.css';

const Pricing = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();
    const [saving, setSaving] = useState(false);

    // Справочники
    const [priceTypes, setPriceTypes] = useState([]);
    const [services, setServices] = useState([]);
    const [items, setItems] = useState([]);
    const [units, setUnits] = useState([]);
    const [pricingCategories, setPricingCategories] = useState([]);

    // Загрузка справочников
    useEffect(() => {
        const loadDicts = async () => {
            try {
                const [ptRes, svcRes, itRes, unRes, pcRes] = await Promise.all([
                    getPriceTypes(),
                    getServices(),
                    getCatalogItems(),
                    getUnits(),
                    getPricingCategories(),
                ]);
                setPriceTypes(Array.isArray(ptRes) ? ptRes : ptRes?.data || []);
                setServices(Array.isArray(svcRes) ? svcRes : svcRes?.data || []);
                setItems(Array.isArray(itRes) ? itRes : itRes?.data || []);
                setUnits(Array.isArray(unRes) ? unRes : unRes?.data || []);
                setPricingCategories(Array.isArray(pcRes) ? pcRes : pcRes?.data || []);
            } catch (e) {
                console.error('LOAD DICTS ERROR:', e);
                addNotification('Ошибка загрузки справочников', 'danger');
            }
        };
        loadDicts();
    }, [addNotification]);

    // useCrud для документов
    const {
        items: documents,
        loading,
        show,
        setShow,
        editing,
        setEditing,
        form,
        setForm,
        del,
        openEdit,
        openAdd,
        load,
    } = useCrud({
        getItems: getPricingDocuments,
        deleteItem: deletePricingDocument,
        initialForm: {
            effectiveDate: new Date().toISOString().slice(0, 10),
            comment: '',
            lines: [],
        },
        entityName: 'Документ ценообразования',
        transformItemForEdit: (item) => ({
            ...item,
            effectiveDate: item.effectiveDate?.slice(0, 10) || new Date().toISOString().slice(0, 10),
            lines: item.lines || [],
        }),
    });

    // Проведение документа
    const handlePost = async (id) => {
        if (!window.confirm('Провести документ?')) return;
        try {
            await postPricingDocument(id);
            addNotification('Документ проведён', 'success');
            await load();
        } catch (e) {
            console.error('POST ERROR:', e);
            addNotification('Ошибка проведения', 'danger');
        }
    };

    // Отмена документа
    const handleCancel = async (id) => {
        if (!window.confirm('Отменить документ?')) return;
        try {
            await cancelPricingDocument(id);
            addNotification('Документ отменён', 'success');
            await load();
        } catch (e) {
            console.error('CANCEL ERROR:', e);
            addNotification('Ошибка отмены', 'danger');
        }
    };

    // Функция сохранения документа (создание/обновление)
    const handleSave = async (payload) => {
        setSaving(true);
        try {
            const data = {
                effectiveDate: payload.effectiveDate,
                comment: payload.comment || '',
                lines: payload.lines.map(line => ({
                    priceTypeId: Number(line.priceTypeId),
                    subjectType: line.subjectType,
                    subjectId: Number(line.subjectId),
                    categoryId: line.categoryId ? Number(line.categoryId) : null,
                    unitId: line.unitId ? Number(line.unitId) : null,
                    minimumQuantity: Number(line.minimumQuantity) || 1,
                    price: Number(line.price),
                })),
            };
            if (editing) {
                await updatePricingDocument(editing.id, data);
                addNotification('Документ обновлён', 'success');
            } else {
                await createPricingDocument(data);
                addNotification('Документ создан', 'success');
            }
            setShow(false);
            setEditing(null);
            setForm({
                effectiveDate: new Date().toISOString().slice(0, 10),
                comment: '',
                lines: [],
            });
            await load();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            addNotification('Ошибка сохранения', 'danger');
        } finally {
            setSaving(false);
        }
    };

    const getStatusBadge = (status) => {
        const map = {
            DRAFT: 'secondary',
            POSTED: 'success',
            CANCELLED: 'danger',
        };
        return map[status] || 'secondary';
    };

    const getStatusText = (status) => {
        const map = {
            DRAFT: 'Черновик',
            POSTED: 'Проведён',
            CANCELLED: 'Отменён',
        };
        return map[status] || status;
    };

    const getPriceTypeName = (id) => priceTypes.find(pt => pt.id === id)?.name || id || '—';

    const columns = [
        { key: 'id', label: 'ID' },
        { key: 'number', label: 'Номер' },
        { key: 'effectiveDate', label: 'Дата действия' },
        { key: 'comment', label: 'Комментарий' },
        {
            key: 'status',
            label: 'Статус',
            format: (val) => <Badge bg={getStatusBadge(val)}>{getStatusText(val)}</Badge>,
        },
        {
            key: 'postedAt',
            label: 'Дата проведения',
        },
        {
            key: 'actions',
            label: 'Действия',
            getDisplayValue: (item) => {
                if (item.status === 'DRAFT') {
                    return (
                        <div className="d-flex gap-1">
                            <Button size="sm" variant="success" onClick={() => handlePost(item.id)}>
                                Провести
                            </Button>
                        </div>
                    );
                }
                if (item.status === 'POSTED') {
                    return (
                        <Button size="sm" variant="warning" onClick={() => handleCancel(item.id)}>
                            Отменить
                        </Button>
                    );
                }
                return null;
            },
        },
    ];

    const addButton = <Button onClick={openAdd}>+ Новый документ</Button>;

    return (
        <div className="pricing-page">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h2>Ценообразование</h2>
                {addButton}
            </div>

            <DataTable
                data={documents}
                columns={columns}
                idField="id"
                itemsPerPage={12}
                addButton={null}
                onEdit={openEdit}
                onDelete={del}
                isMobile={isMobile}
                clickableColumnKey="number"
            />

            <PricingModal
                show={show}
                onHide={() => setShow(false)}
                editing={editing}
                form={form}
                setForm={setForm}
                priceTypes={priceTypes}
                services={services}
                items={items}
                units={units}
                pricingCategories={pricingCategories}
                onSave={handleSave}
                loading={saving || loading}
            />
        </div>
    );
};

export default Pricing;