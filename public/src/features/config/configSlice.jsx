import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../api/api';

// --- Дефолтная конфигурация (полный скелет) ---
export const DEFAULT_CONFIG = {
    preferences: {
        theme: {
            primaryColor: '#2563eb',
            sidebarColor: '#0f172a',
        },
        tables: {
            appointments: {
                visibleColumns: ['dateTime', 'clientId', 'carId', 'serviceId', 'employeeId', 'status', 'washBayId', 'price'],
                columnAliases: {},
            },
            carWashes: {
                visibleColumns: ['name', 'address', 'isActive'],
                columnAliases: {},
            },
            clients: {
                visibleColumns: ['name', 'phone', 'email', 'preferences'],
                columnAliases: {},
            },
            dashBoard: {
                visibleColumns: [],
                columnAliases: {},
            },
            employees: {
                visibleColumns: ['name', 'phone', 'role'],
                columnAliases: {},
            },
            loadDashboard: {
                visibleColumns: [],
                columnAliases: {},
            },
            services: {
                visibleColumns: ['name', 'type', 'price'],
                columnAliases: {},
            },
            shifts: {
                visibleColumns: ['employee', 'start', 'end', 'carsCount'],
                columnAliases: {},
            },
            washBays: {
                visibleColumns: ['name', 'carWashId', 'isActive'],
                columnAliases: {},
            },
        },
        labels: {
            dashboardTitle: 'Панель управления',
            appointmentsTab: 'Записи',
        },
        navigation: [
            { id: '/', label: 'Дашборд', icon: 'bi-speedometer2', enabled: true },
            { id: '/clients', label: 'Клиенты', icon: 'bi-people', enabled: true },
            { id: '/cars', label: 'Автомобили', icon: 'bi-car-front', enabled: true },
            { id: '/services', label: 'Услуги', icon: 'bi-tools', enabled: true },
            { id: '/employees', label: 'Сотрудники', icon: 'bi-person-badge', enabled: true },
            { id: '/appointments', label: 'Записи', icon: 'bi-calendar-check', enabled: true },

            // Группа "Склад"
            { id: 'group-warehouse', label: 'Склад', icon: 'bi-box-seam', enabled: true, group: true },
            { id: '/receipts', label: 'Поступление товаров', icon: 'bi-arrow-down-circle', enabled: true, group: 'Склад' },
            { id: '/disposals', label: 'Списание товаров', icon: 'bi-arrow-up-circle', enabled: true, group: 'Склад' },
            { id: '/transfers', label: 'Перемещение товаров', icon: 'bi-arrow-left-right', enabled: true, group: 'Склад' },
            { id: '/inventory', label: 'Инвентаризация', icon: 'bi-clipboard-check', enabled: true, group: 'Склад' },
            { id: '/warehouse-items', label: 'Товары', icon: 'bi-box', enabled: true, group: 'Склад' },
            { id: '/counterparties', label: 'Контрагенты', icon: 'bi-building', enabled: true, group: 'Склад' },
            { id: '/warehouses', label: 'Склады', icon: 'bi-warehouse', enabled: true, group: 'Склад' },
            { id: '/lots', label: 'Партии', icon: 'bi-upc-scan', enabled: true, group: 'Склад' },
            { id: '/units', label: 'Единицы измерения', icon: 'bi-rulers', enabled: true, group: 'Склад' },
            { id: '/unit-types', label: 'Типы единиц', icon: 'bi-rulers', enabled: true, group: 'Склад' },
            { id: '/pricing', label: 'Ценообразование', icon: 'bi-tag', enabled: true, group: 'Склад' },
            { id: '/disposal-reasons', label: 'Причины списания', icon: 'bi-exclamation-triangle', enabled: true, group: 'Склад' },

            // ========== НОВАЯ ГРУППА "ЗАКУПКИ" ==========
            // <-- ДОБАВЛЕНО ДЛЯ ЗАКУПОК
            { id: 'group-purchasing', label: 'Закупки', icon: 'bi-cart', enabled: true, group: true },
            { id: '/purchasing/suppliers', label: 'Поставщики', icon: 'bi-building', enabled: true, group: 'Закупки' },

            { id: '/schedule', label: 'Расписание', icon: 'bi-calendar-week', enabled: true },


            { id: '/shifts', label: 'Смены', icon: 'bi-clock', enabled: true },
            { id: '/carwashes', label: 'Мойки', icon: 'bi-building', enabled: true },
            { id: '/washbays', label: 'Моечные места', icon: 'bi-geo-alt', enabled: true },
            // { id: '/load-dashboard', label: 'Загрузка моек', icon: 'bi-calendar-week', enabled: true },
            { id: '/calendar', label: 'Календарь', icon: 'bi-calendar3', enabled: true },
            { id: '/settings', label: 'Настройки', icon: 'bi-gear', enabled: true },
        ],
    },
};

// --- Вспомогательные функции ---
function computeDelta(oldFull, newFull) {
    const delta = {};
    const traverse = (newObj, oldObj, path = '') => {
        for (const key in newObj) {
            if (!Object.prototype.hasOwnProperty.call(newObj, key)) continue;
            const newVal = newObj[key];
            const oldVal = oldObj?.[key];
            const currentPath = path ? `${path}.${key}` : key;
            if (typeof newVal === 'object' && newVal !== null && !Array.isArray(newVal)) {
                traverse(newVal, oldVal, currentPath);
            } else if (JSON.stringify(newVal) !== JSON.stringify(oldVal)) {
                delta[currentPath] = newVal;
            }
        }
    };
    traverse(newFull, oldFull);
    return delta;
}

function mergeDeep(target, source) {
    const result = { ...target };
    for (const key in source) {
        if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
            result[key] = mergeDeep(target[key] || {}, source[key]);
        } else {
            result[key] = source[key];
        }
    }
    return result;
}

// --- Асинхронные загрузки конфигов и сохранения ---
export const loadConfig = createAsyncThunk(
    'config/load',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get('/user/config');
            const data = response.data || {};
            // Глубокое слияние дефолта с данными от бэка, чтобы гарантировать наличие всех полей
            // return mergeDeep(DEFAULT_CONFIG, data);
            return DEFAULT_CONFIG;
        } catch (err) {
            if (err.response?.status === 404) {
                return DEFAULT_CONFIG;
            }
            return rejectWithValue(err.response?.data);
        }
    }
);

export const saveConfigs = createAsyncThunk(
    'config/save',
    async (draftConfig, { getState, rejectWithValue }) => {
        try {
            const oldConfig = getState().config.config;
            const delta = computeDelta(oldConfig, draftConfig);
            if (Object.keys(delta).length === 0) {
                return draftConfig; // ничего не менялось
            }
            await api.patch('/user/config', delta);
            return draftConfig;
        } catch (err) {
            return rejectWithValue(err.response?.data);
        }
    }
);

// --- Слайс ---
const configSlice = createSlice({
    name: 'config',
    initialState: {
        config: DEFAULT_CONFIG,
        draftConfig: DEFAULT_CONFIG,
        isEditing: false,
        loading: 'idle',
        error: null,
    },
    reducers: {
        startEditing(state) {
            state.isEditing = true;
            state.draftConfig = JSON.parse(JSON.stringify(state.config));
        },
        cancelEditing(state) {
            state.isEditing = false;
            state.draftConfig = JSON.parse(JSON.stringify(state.config));
            state.error = null;
        },
        updateDraft(state, action) {
            state.draftConfig = mergeDeep(state.draftConfig, action.payload);
        },
        resetToDefault(state) {
            state.config = DEFAULT_CONFIG;
            state.draftConfig = DEFAULT_CONFIG;
            state.isEditing = false;
        },
        localSave(state) {
            state.config = JSON.parse(JSON.stringify(state.draftConfig));
            state.isEditing = false;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(loadConfig.pending, (state) => {
                state.loading = 'loading';
            })
            .addCase(loadConfig.fulfilled, (state, action) => {
                state.loading = 'succeeded';
                state.config = action.payload;
                state.draftConfig = action.payload;
                state.isEditing = false;
                state.error = null;
            })
            .addCase(loadConfig.rejected, (state, action) => {
                state.loading = 'failed';
                state.error = action.payload;
            })
            .addCase(saveConfigs.pending, (state) => {
                state.loading = 'loading';
            })
            .addCase(saveConfigs.fulfilled, (state, action) => {
                state.loading = 'succeeded';
                state.config = action.payload;
                state.draftConfig = action.payload;
                state.isEditing = false;
                state.error = null;
            })
            .addCase(saveConfigs.rejected, (state, action) => {
                state.loading = 'failed';
                state.error = action.payload;
            });
    },
});

export const { startEditing, cancelEditing, updateDraft, resetToDefault, localSave } = configSlice.actions;
export default configSlice.reducer;