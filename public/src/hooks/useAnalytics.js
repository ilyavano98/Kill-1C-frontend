/**
 * Хук useAnalytics – управление загрузкой аналитических данных.
 * Принимает начальные фильтры, возвращает данные, состояние загрузки,
 * текущие фильтры, функцию обновления фильтров и функцию перезагрузки.
 */
import { useState, useEffect, useCallback } from 'react';
import { getAnalytics } from '../api/api';
import { useNotification } from '../components/NotificationProvider';

export const useAnalytics = (initialFilters = {}) => {
    const { addNotification } = useNotification();

    const [filters, setFilters] = useState({
        from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        to: new Date().toISOString().slice(0, 10),
        carWashId: '',
        expiryDays: 30,
        ...initialFilters,
    });

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (filters.from) params.from = filters.from;
            if (filters.to) params.to = filters.to;
            if (filters.carWashId) params.carWashId = Number(filters.carWashId);
            if (filters.expiryDays) params.expiryDays = Number(filters.expiryDays);
            const response = await getAnalytics(params);
            setData(response.data);
        } catch (e) {
            console.error('ANALYTICS ERROR:', e);
            addNotification('Ошибка загрузки аналитики', 'danger');
        } finally {
            setLoading(false);
        }
    }, [filters, addNotification]);

    useEffect(() => {
        load();
    }, [load]);

    const updateFilters = (newFilters) => {
        setFilters((prev) => ({ ...prev, ...newFilters }));
    };

    return { data, loading, filters, updateFilters, reload: load };
};