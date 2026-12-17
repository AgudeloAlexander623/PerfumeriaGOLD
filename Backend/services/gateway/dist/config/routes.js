/**
 * Rutas del contrato público. Los servicios internos exponen el mismo
 * base path `/api/v1`, por eso el proxy conserva el prefijo.
 */
export const gatewayRoutes = [
    {
        prefix: '/api/v1/auth',
        upstream: 'security',
        auth: 'public',
        authRateLimit: true,
    },
    {
        prefix: '/api/v1/users',
        upstream: 'security',
        auth: 'authenticated',
    },
    {
        prefix: '/api/v1/products',
        upstream: 'catalog',
        auth: 'public',
        methods: ['GET', 'HEAD'],
    },
    {
        prefix: '/api/v1/brands',
        upstream: 'catalog',
        auth: 'public',
        methods: ['GET', 'HEAD'],
    },
    {
        prefix: '/api/v1/categories',
        upstream: 'catalog',
        auth: 'public',
        methods: ['GET', 'HEAD'],
    },
    {
        prefix: '/api/v1/cart',
        upstream: 'orders',
        auth: 'authenticated',
    },
    {
        prefix: '/api/v1/addresses',
        upstream: 'orders',
        auth: 'authenticated',
    },
    {
        prefix: '/api/v1/orders',
        upstream: 'orders',
        auth: 'authenticated',
    },
    {
        prefix: '/api/v1/admin/products',
        upstream: 'catalog',
        auth: 'admin',
    },
    {
        prefix: '/api/v1/admin/brands',
        upstream: 'catalog',
        auth: 'admin',
    },
    {
        prefix: '/api/v1/admin/categories',
        upstream: 'catalog',
        auth: 'admin',
    },
    {
        prefix: '/api/v1/admin/orders',
        upstream: 'orders',
        auth: 'admin',
    },
    {
        prefix: '/api/v1/admin/audit',
        upstream: 'catalog',
        auth: 'admin',
    },
];
//# sourceMappingURL=routes.js.map