import { useState, useEffect, useCallback, useRef } from 'react';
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
    const debounceTimer = useRef(null);

    const load = useCallback(async (currentFilters) => {
        setLoading(true);
        try {
            const params = {};
            if (currentFilters.from) params.from = currentFilters.from;
            if (currentFilters.to) params.to = currentFilters.to;
            if (currentFilters.carWashId) params.carWashId = Number(currentFilters.carWashId);
            if (currentFilters.expiryDays) params.expiryDays = Number(currentFilters.expiryDays);
            const response = await getAnalytics(params);
            setData(response.data);
        } catch (e) {
            console.error('ANALYTICS ERROR:', e);
            addNotification('Ошибка загрузки аналитики', 'danger');
        } finally {
            setLoading(false);
        }
    }, [addNotification]);

    // debounced-версия загрузки (с задержкой 300 мс)
    const debouncedLoad = useCallback((currentFilters) => {
        if (debounceTimer.current) {
            clearTimeout(debounceTimer.current);
        }
        debounceTimer.current = setTimeout(() => {
            load(currentFilters);
        }, 300);
    }, [load]);

    // Первоначальная загрузка и загрузка при изменении фильтров (с debounce)
    useEffect(() => {
        debouncedLoad(filters);
        return () => {
            if (debounceTimer.current) {
                clearTimeout(debounceTimer.current);
            }
        };
    }, [filters, debouncedLoad]);

    // Ручная перезагрузка (без debounce, мгновенно)
    const reload = useCallback(() => {
        if (debounceTimer.current) {
            clearTimeout(debounceTimer.current);
        }
        load(filters);
    }, [load, filters]);

    const updateFilters = useCallback((newFilters) => {
        setFilters((prev) => ({ ...prev, ...newFilters }));
    }, []);

    return { data, loading, filters, updateFilters, reload };
};