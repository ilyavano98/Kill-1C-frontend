// Статусы заявок на закупку
export const REQUISITION_STATUS_MAP = {
    DRAFT: { bg: 'secondary', label: 'Черновик' },
    PENDING_APPROVAL: { bg: 'warning', label: 'Ожидает согласования' },
    APPROVED: { bg: 'success', label: 'Согласована' },
    PARTIALLY_ORDERED: { bg: 'info', label: 'Частично заказана' },
    ORDERED: { bg: 'primary', label: 'Заказана' },
    REJECTED: { bg: 'danger', label: 'Отклонена' },
    CANCELLED: { bg: 'dark', label: 'Отменена' },
};

// Статусы заказов поставщику
export const ORDER_STATUS_MAP = {
    DRAFT: { bg: 'secondary', label: 'Черновик' },
    APPROVED: { bg: 'success', label: 'Согласован' },
    SENT: { bg: 'info', label: 'Отправлен' },
    CONFIRMED: { bg: 'primary', label: 'Подтверждён' },
    PARTIALLY_RECEIVED: { bg: 'warning', label: 'Частично получен' },
    RECEIVED: { bg: 'success', label: 'Получен' },
    CANCELLED: { bg: 'dark', label: 'Отменён' },
    CLOSED: { bg: 'secondary', label: 'Закрыт' },
};

// Источники документов
export const SOURCE_LABELS = {
    AUTOMATIC: 'Авто',
    MANUAL: 'Ручная',
};

// Хелпер для бейджа статуса заявки
export const getRequisitionStatusBadge = (status) => {
    const s = REQUISITION_STATUS_MAP[status] || { bg: 'secondary', label: status || '—' };
    return { bg: s.bg, label: s.label };
};

// Хелпер для бейджа статуса заказа
export const getOrderStatusBadge = (status) => {
    const s = ORDER_STATUS_MAP[status] || { bg: 'secondary', label: status || '—' };
    return { bg: s.bg, label: s.label };
};