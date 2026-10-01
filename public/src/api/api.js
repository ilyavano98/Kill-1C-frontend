import axios from 'axios';

const apiUrl = process.env.REACT_APP_API_URL;

// Основной экземпляр для авторизованных запросов (админка)
const api = axios.create({
    baseURL: apiUrl + '/api',
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    config.headers['Content-Type'] = 'application/json;charset=UTF-8';
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Перехватчик для превращения объекта в массив.
// Включается только явным флагом list: true в конфиге конкретного запроса
// (см. getList ниже), чтобы новые эндпоинты с пагинацией не обрабатывались по ошибке.
api.interceptors.response.use(
    (response) => {
        if (response.config.list && !Array.isArray(response.data)) {
            console.warn(`API вернул объект вместо массива для ${response.config.url}, преобразуем в массив`);
            return { ...response, data: [response.data] };
        }
        return response;
    },
    (error) => Promise.reject(error)
);

// GET списков legacy-CRM: помечаем запрос флагом list, чтобы интерцептор
// мог обернуть одиночный объект в массив (защита от старого поведения бэкенда)
const getList = (url, config) => api.get(url, { ...config, list: true });

// Публичный экземпляр для запросов виджета (без авторизации)
const publicApi = axios.create({
    baseURL: apiUrl + '/api',
});

// --- Клиенты ---
export const getClients = () => getList('/clients');
export const createClient = (data) => api.post('/clients', data);
export const updateClient = (id, data) => api.put(`/clients/${id}`, data);
export const deleteClient = (id) => api.delete(`/clients/${id}`);

// --- Автомобили ---
export const getCars = () => getList('/cars');
export const createCar = (data) => api.post('/cars', data);
export const updateCar = (id, data) => api.put(`/cars/${id}`, data);
export const deleteCar = (id) => api.delete(`/cars/${id}`);

// --- Услуги ---
export const getServices = () => getList('/services');
export const createService = (data) => api.post('/services', data);
export const updateService = (id, data) => api.put(`/services/${id}`, data);
export const deleteService = (id) => api.delete(`/services/${id}`);

// --- Сотрудники ---
export const getEmployees = () => getList('/employees');
export const createEmployee = (data) => api.post('/employees', data);
export const updateEmployee = (id, data) => api.put(`/employees/${id}`, data);
export const deleteEmployee = (id) => api.delete(`/employees/${id}`);

// --- Визиты (универсальная проекция записей, organizations-api.md) ---
// Чтение/создание/изменение — через /visits (resourceId приоритетнее washBayId).
// Удаление и «recent» остались на legacy-маршрутах /appointments —
// универсальных аналогов в доках пока нет.
export const getVisits = (params) => api.get('/visits', { params });
export const createVisit = (data) => api.post('/visits', data);
export const updateVisit = (id, data) => api.put(`/visits/${id}`, data);
// TODO(бэк): запросить универсальные аналоги DELETE /visits/{id} и GET /visits/recent
// (см. §11 docs/api-map.md) — пока оставлены legacy-эндпоинты /appointments.
export const deleteAppointment = (id) => api.delete(`/appointments/${id}`);
export const getRecentAppointments = () => getList('/appointments/recent');

// --- Смены ---
export const getShifts = () => getList('/shifts');
export const createShift = (data) => api.post('/shifts', data);
export const updateShift = (id, data) => api.put(`/shifts/${id}`, data);
export const deleteShift = (id) => api.delete(`/shifts/${id}`);

// --- Организации (универсальная замена /carwashes; те же строки БД) ---
// PUT — полная замена: шлём полное тело (name/address/isActive/parentId/type),
// иначе отсутствующие поля сбрасываются в дефолты бэкенда
export const getOrganizations = () => api.get('/organizations');
export const createOrganization = (data) => api.post('/organizations', data);
export const updateOrganization = (id, data) => api.put(`/organizations/${id}`, data);
export const deleteOrganization = (id) => api.delete(`/organizations/${id}`);

// --- Ресурсы (универсальная замена /washbays; те же строки БД) ---
// PUT — полная замена: type шлём явно, иначе бэкенд сбросит его в WORKPLACE
export const getResources = (params) => api.get('/resources', { params });
export const createResource = (data) => api.post('/resources', data);
export const updateResource = (id, data) => api.put(`/resources/${id}`, data);
export const deleteResource = (id) => api.delete(`/resources/${id}`);

// --- Объекты клиента (универсальная платформа, customer-objects-api.md) ---
// Схема типа (FieldDefinition[]) → metadata-driven UI. PUT — полная замена:
// обязателен version в теле (или If-Match), ошибки 412/428.
// DELETE — мягкая архивация (ARCHIVED), восстановление — POST /{id}/restore.
// Файлы /{id}/files, связи /{id}/relations и привязка к записям /appointments/{id} — follow-up.
export const getCustomerObjectTypes = () => api.get('/customer-objects/types');
export const getCustomerObjectsPage = (params) => api.get('/customer-objects/page', { params });
export const createCustomerObject = (data) => api.post('/customer-objects', data);
export const updateCustomerObject = (id, data) => api.put(`/customer-objects/${id}`, data);
export const archiveCustomerObject = (id) => api.delete(`/customer-objects/${id}`);
export const restoreCustomerObject = (id) => api.post(`/customer-objects/${id}/restore`);
// Управление схемой типа (§5 контракта; требует прав администратора):
// POST /types — code по правилу [A-Z][A-Z0-9_]*, повторный код → 409
export const createCustomerObjectType = (data) => api.post('/customer-objects/types', data);
// POST /types/{typeId}/fields — добавляет поле, увеличивает schemaVersion типа на 1
export const addCustomerObjectTypeField = (typeId, data) =>
    api.post(`/customer-objects/types/${typeId}/fields`, data);
// PUT /types/{typeId}/fields/{fieldId} — изменение поля (ключ стабилен,
// значения транзакционно преобразуются; active=false удаляет значение из карточек)
export const updateCustomerObjectTypeField = (typeId, fieldId, data) =>
    api.put(`/customer-objects/types/${typeId}/fields/${fieldId}`, data);

// --- Аудит (audit-api.md): журнал только для чтения ---
// entityType: CLIENT | CAR | SERVICE | EMPLOYEE | APPOINTMENT
export const getAuditHistory = (entityType, entityId) =>
    api.get(`/audit/${entityType}/${entityId}`);

// --- Бизнесы/tenants (industry-templates-api.md §4) ---
// Список бизнесов текущего пользователя с активным membership
export const getMyBusinesses = () => api.get('/businesses');

// --- Отраслевые шаблоны (industry-templates-api.md §7-8) ---
// Каталог: без businessId — активные системные шаблоны; с businessId —
// системные + пользовательские шаблоны этого бизнеса (требуется membership)
export const getIndustryTemplates = (businessId) =>
    api.get('/industry-templates', { params: businessId ? { businessId } : {} });

// Версия шаблона: ответ содержит десериализованное поле definition
export const getIndustryTemplateVersion = (versionId) =>
    api.get(`/industry-template-versions/${versionId}`);

// Preview установки (только OWNER): ничего не записывает;
// actions: CREATE | UNCHANGED, conflicts: CONFLICT (+ reason)
export const previewTemplateInstallation = (businessId, templateId, versionId) =>
    api.post(`/businesses/${businessId}/template-installations/${templateId}/preview`, { versionId });

// Установка версии (только OWNER): при конфликтах 409 и ничего не применяется
export const installTemplate = (businessId, templateId, versionId) =>
    api.post(`/businesses/${businessId}/template-installations/${templateId}`, { versionId });

// --- Дашборд загрузки ---
// getDashboardStats/getDashboardCharts (/dashboard/*) удалены (Фаза 0): мёртвый код,
// нигде не использовались, заменены модулем /analytics
export const getLoadDashboard = (date) => api.get('/load-dashboard', { params: { date } });

// --- Поиск ---
export const search = (query) => api.get('/search', { params: { q: query } });

// --- ВИДЖЕТЫ (админские эндпоинты, с авторизацией) ---
export const getWidgets = () => api.get('/widgets');
export const createWidget = (data) => api.post('/widgets', data);
export const updateWidget = (id, data) => api.put(`/widgets/${id}`, data);
export const deleteWidget = (id) => api.delete(`/widgets/${id}`);

// --- ВИДЖЕТЫ (публичные эндпоинты, без авторизации) ---
export const getWidgetConfig = (id) => publicApi.get(`/widgets/${id}/config`);
export const submitWidgetForm = (id, data) => publicApi.post(`/widgets/${id}/submit`, data);

// ============================================================
//  СКЛАДСКОЙ УЧЕТ
// ============================================================

// ---- СПРАВОЧНИКИ ----
// Места хранения (склады, магазины, транзит и т.д.)
export const getLocations = () => api.get('/inventory/catalog/locations');
export const createLocation = (data) => api.post('/inventory/catalog/locations', data);
export const updateLocation = (id, data) => api.put(`/inventory/catalog/locations/${id}`, data);
export const deleteLocation = (id) => api.delete(`/inventory/catalog/locations/${id}`);

// Типы единиц измерения
export const getUnitTypes = () => api.get('/inventory/catalog/unit-types');
export const createUnitType = (data) => api.post('/inventory/catalog/unit-types', data);
export const updateUnitType = (id, data) => api.put(`/inventory/catalog/unit-types/${id}`, data);
export const deleteUnitType = (id) => api.delete(`/inventory/catalog/unit-types/${id}`);

// Номенклатура (товары, оборудование)
export const getCatalogItems = () => api.get('/inventory/catalog/items');
export const createCatalogItem = (data) => api.post('/inventory/catalog/items', data);
export const updateCatalogItem = (id, data) => api.put(`/inventory/catalog/items/${id}`, data);
export const deleteCatalogItem = (id) => api.delete(`/inventory/catalog/items/${id}`);

// Единицы измерения товаров (привязка к конкретному товару)
export const getUnits = (params) => api.get('/inventory/catalog/units', { params });
export const getItemUnits = (itemId, params) => api.get('/inventory/catalog/units/page', { params: { itemId, ...params } });
export const createItemUnit = (itemId, data) => api.post(`/inventory/catalog/items/${itemId}/units`, data);
export const createUnit = (data) => api.post('/inventory/catalog/units', data);
export const updateUnit = (id, data) => api.put(`/inventory/catalog/units/${id}`, data);
export const deleteUnit = (id) => api.delete(`/inventory/catalog/units/${id}`);

// Партии и серийные номера
export const getCatalogLots = () => api.get('/inventory/catalog/lots');
export const createCatalogLot = (data) => api.post('/inventory/catalog/lots', data);
export const updateCatalogLot = (id, data) => api.put(`/inventory/catalog/lots/${id}`, data);
export const deleteCatalogLot = (id) => api.delete(`/inventory/catalog/lots/${id}`);

// Категории товаров
export const getCategories = () => api.get('/inventory/catalog/categories');
export const createCategory = (data) => api.post('/inventory/catalog/categories', data);
export const updateCategory = (id, data) => api.put(`/inventory/catalog/categories/${id}`, data);
export const deleteCategory = (id) => api.delete(`/inventory/catalog/categories/${id}`);

// Сотрудники материального учёта (отдельно от основных сотрудников CRM)
export const getInventoryEmployees = () => api.get('/inventory/catalog/employees');
export const createInventoryEmployee = (data) => api.post('/inventory/catalog/employees', data);
export const updateInventoryEmployee = (id, data) => api.put(`/inventory/catalog/employees/${id}`, data);
export const deleteInventoryEmployee = (id) => api.delete(`/inventory/catalog/employees/${id}`);

// ---- СКЛАДСКИЕ ОПЕРАЦИИ ----
// Поступления товаров
export const getReceipts = (params) => api.get('/inventory/receipts', { params });
export const createReceipt = (data) => api.post('/inventory/receipts', data);
export const updateReceipt = (id, data) => api.put(`/inventory/receipts/${id}`, data);
export const deleteReceipt = (id) => api.delete(`/inventory/receipts/${id}`);

// Остатки (балансы)
export const getBalances = (params) => api.get('/inventory/balances', { params });

// Перемещения
export const getTransfers = (params) => api.get('/inventory/transfers', { params });
export const createTransfer = (data) => api.post('/inventory/transfers', data);
export const updateTransfer = (id, data) => api.put(`/inventory/transfers/${id}`, data);
export const deleteTransfer = (id) => api.delete(`/inventory/transfers/${id}`);
export const shipTransfer = (id, data) => api.post(`/inventory/transfers/${id}/ship`, data);
export const receiveTransfer = (id, data) => api.post(`/inventory/transfers/${id}/receive`, data);
export const discrepancyTransfer = (id, data) => api.post(`/inventory/transfers/${id}/discrepancy`, data);
export const returnTransfer = (id, data) => api.post(`/inventory/transfers/${id}/return`, data);
export const cancelTransfer = (id) => api.post(`/inventory/transfers/${id}/cancel`);

// Инвентаризация
export const getInventoryCounts = (params) => api.get('/inventory/inventory-counts', { params });
export const createInventoryCount = (data) => api.post('/inventory/inventory-counts', data);
export const updateInventoryCount = (id, data) => api.put(`/inventory/inventory-counts/${id}`, data);
export const deleteInventoryCount = (id) => api.delete(`/inventory/inventory-counts/${id}`);

// Списания
export const getDisposals = (params) => api.get('/inventory/disposals', { params });
export const createDisposal = (data) => api.post('/inventory/disposals', data);
export const updateDisposal = (id, data) => api.put(`/inventory/disposals/${id}`, data);
export const deleteDisposal = (id) => api.delete(`/inventory/disposals/${id}`);


// Журнал движений
export const getMovements = (params) => api.get('/inventory/movements', { params });

// Выдача имущества сотрудникам
export const getEmployeeAssets = (params) => api.get('/inventory/employee-assets', { params });
export const createEmployeeAsset = (data) => api.post('/inventory/employee-assets', data);
export const returnEmployeeAsset = (id, data) => api.post(`/inventory/employee-assets/${id}/return`, data);

// Назначение материально ответственных лиц
export const createResponsibility = (data) => api.post('/inventory/responsibilities', data);
export const getResponsibilities = (params) => api.get('/inventory/responsibilities', { params });

// --- Аналитика ---
export const getAnalytics = (params) => api.get('/analytics', { params });
export const getServiceEconomics = (serviceId, params) => api.get(`/analytics/services/${serviceId}/economics`, { params });


// ---- Контрагенты ----
export const getCounterparties = (params) => api.get('/counterparties', { params });
export const createCounterparty = (data) => api.post('/counterparties', data);
export const updateCounterparty = (id, data) => api.put(`/counterparties/${id}`, data);
export const deleteCounterparty = (id) => api.delete(`/counterparties/${id}`);

// ---- Адреса ----
export const getAddresses = (id) => api.get(`/counterparties/${id}/addresses`);
export const createAddress = (id, data) => api.post(`/counterparties/${id}/addresses`, data);
export const updateAddress = (id, addressId, data) => api.put(`/counterparties/${id}/addresses/${addressId}`, data);
export const deleteAddress = (id, addressId) => api.delete(`/counterparties/${id}/addresses/${addressId}`);

// ---- Банковские счета ----
export const getBankAccounts = (id) => api.get(`/counterparties/${id}/bank-accounts`);
export const createBankAccount = (id, data) => api.post(`/counterparties/${id}/bank-accounts`, data);
export const updateBankAccount = (id, accountId, data) => api.put(`/counterparties/${id}/bank-accounts/${accountId}`, data);
export const deleteBankAccount = (id, accountId) => api.delete(`/counterparties/${id}/bank-accounts/${accountId}`);

// ---- Контакты ----
export const getContacts = (id) => api.get(`/counterparties/${id}/contacts`);
export const createContact = (id, data) => api.post(`/counterparties/${id}/contacts`, data);
export const updateContact = (id, contactId, data) => api.put(`/counterparties/${id}/contacts/${contactId}`, data);
export const deleteContact = (id, contactId) => api.delete(`/counterparties/${id}/contacts/${contactId}`);

// ---- Договоры ----
export const getContracts = (id) => api.get(`/counterparties/${id}/contracts`);
export const createContract = (id, data) => api.post(`/counterparties/${id}/contracts`, data);
export const updateContract = (id, contractId, data) => api.put(`/counterparties/${id}/contracts/${contractId}`, data);
export const deleteContract = (id, contractId) => api.delete(`/counterparties/${id}/contracts/${contractId}`);

// ---- ЭДО-профили ----
export const getEdoProfiles = (id) => api.get(`/counterparties/${id}/edo-profiles`);
export const createEdoProfile = (id, data) => api.post(`/counterparties/${id}/edo-profiles`, data);
export const updateEdoProfile = (id, profileId, data) => api.put(`/counterparties/${id}/edo-profiles/${profileId}`, data);
export const deleteEdoProfile = (id, profileId) => api.delete(`/counterparties/${id}/edo-profiles/${profileId}`);

// ---- Ценообразование ----
// Виды цен
export const getPriceTypes = () => api.get('/pricing/types');
export const createPriceType = (data) => api.post('/pricing/types', data);
export const updatePriceType = (id, data) => api.put(`/pricing/types/${id}`, data);
export const deletePriceType = (id) => api.delete(`/pricing/types/${id}`);

// Документы установки цен
export const getPricingDocuments = (params) => api.get('/pricing/documents', { params });
export const createPricingDocument = (data) => api.post('/pricing/documents', data);
export const updatePricingDocument = (id, data) => api.put(`/pricing/documents/${id}`, data);
export const deletePricingDocument = (id) => api.delete(`/pricing/documents/${id}`);
export const postPricingDocument = (id) => api.post(`/pricing/documents/${id}/post`);
export const cancelPricingDocument = (id) => api.post(`/pricing/documents/${id}/cancel`);

// Строки документа (получение)
export const getPricingDocumentLines = (id) => api.get(`/pricing/documents/${id}/lines`);

// Категории ценообразования
export const getPricingCategories = () => api.get('/pricing/categories');
export const createPricingCategory = (data) => api.post('/pricing/categories', data);
export const updatePricingCategory = (id, data) => api.put(`/pricing/categories/${id}`, data);
export const deletePricingCategory = (id) => api.delete(`/pricing/categories/${id}`);

// Расчёт цены (quote)
export const getPriceQuote = (data) => api.post('/pricing/quote', data);

// Прайс-лист
export const getPriceList = (params) => api.get('/pricing/price-list', { params });
export const getPriceListCsv = (params) => api.get('/pricing/price-list.csv', { params, responseType: 'text' });
export const getPriceListPdf = (params) => api.get('/pricing/price-list.pdf', { params, responseType: 'blob' });

// ============================================================
//  ЗАКУПКИ (PURCHASING)
// ============================================================

// ---- Поставщики (совместимый фасад с контрагентами) ----
export const getSuppliers = (params) => api.get('/purchasing/suppliers', { params });
export const createSupplier = (data) => api.post('/purchasing/suppliers', data);
export const updateSupplier = (id, data) => api.put(`/purchasing/suppliers/${id}`, data);
export const deleteSupplier = (id) => api.delete(`/purchasing/suppliers/${id}`);

// ---- Причины списания (администрирование склада) ----
export const getDisposalReasons = (params) => api.get('/inventory/administration/disposal-reasons', { params });
export const createDisposalReason = (data) => api.post('/inventory/administration/disposal-reasons', data);
export const updateDisposalReason = (id, data) => api.put(`/inventory/administration/disposal-reasons/${id}`, data);
export const deleteDisposalReason = (id) => api.delete(`/inventory/administration/disposal-reasons/${id}`);

// ---- Условия поставки товара ----
export const getSupplierItems = (params) => api.get('/purchasing/supplier-items', { params });
export const createSupplierItem = (data) => api.post('/purchasing/supplier-items', data);
export const updateSupplierItem = (id, data) => api.put(`/purchasing/supplier-items/${id}`, data);
export const deleteSupplierItem = (id) => api.delete(`/purchasing/supplier-items/${id}`);

// ---- История цен ----
export const getSupplierItemPrices = (supplierItemId) => api.get(`/purchasing/supplier-items/${supplierItemId}/prices`);
export const createSupplierPrice = (supplierItemId, data) => api.post(`/purchasing/supplier-items/${supplierItemId}/prices`, data);
export const activateSupplierPrice = (priceId) => api.post(`/purchasing/prices/${priceId}/activate`);

// ---- Политики пополнения ----
export const getReplenishmentPolicies = (params) => api.get('/purchasing/replenishment-policies', { params });
export const saveReplenishmentPolicy = (data) => api.put('/purchasing/replenishment-policies', data);
export const deleteReplenishmentPolicy = (id) => api.delete(`/purchasing/replenishment-policies/${id}`);

// ---- Автоматическое планирование ----
export const runPurchasingPlanning = () => api.post('/purchasing/planning/run');

// ---- Заявки на закупку ----
export const getRequisitions = (params) => api.get('/purchasing/requisitions', { params });
export const createRequisition = (data) => api.post('/purchasing/requisitions', data);
export const approveRequisition = (id) => api.post(`/purchasing/requisitions/${id}/approve`);
export const rejectRequisition = (id) => api.post(`/purchasing/requisitions/${id}/reject`);
export const cancelRequisition = (id) => api.post(`/purchasing/requisitions/${id}/cancel`);

// ---- Заказы поставщику ----
export const getOrders = (params) => api.get('/purchasing/orders', { params });
export const getOverdueOrders = () => api.get('/purchasing/orders/overdue');
export const createOrder = (data) => api.post('/purchasing/orders', data);
export const approveOrder = (id) => api.post(`/purchasing/orders/${id}/approve`);
export const sendOrder = (id) => api.post(`/purchasing/orders/${id}/send`);
export const confirmOrder = (id) => api.post(`/purchasing/orders/${id}/confirm`);
export const cancelOrder = (id) => api.post(`/purchasing/orders/${id}/cancel`);

// ---- Приёмки заказов ----
export const getPurchaseReceipts = (params) => api.get('/purchasing/receipts', { params });
export const getOrderReceipts = (orderId) => api.get(`/purchasing/orders/${orderId}/receipts`);
export const createPurchaseReceipt = (orderId, data) =>
    api.post(`/purchasing/orders/${orderId}/receipts`, data);

// ---- Расхождения ----
export const getDiscrepancies = (params) => api.get('/purchasing/discrepancies', { params });
export const resolveDiscrepancy = (id, data) =>
    api.post(`/purchasing/discrepancies/${id}/resolve`, data);

export default api;