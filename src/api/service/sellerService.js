import sellerAxiosInstance from '../axios/axiosInstance'
import SELLER_ENDPOINTS    from '../axios/apiEndpoints'

const sellerService = {

  // AUTH
  logout: () =>
    sellerAxiosInstance.post(SELLER_ENDPOINTS.LOGOUT),

  // SELLER PROFILE
  getMyProfile: () =>
    sellerAxiosInstance.get(SELLER_ENDPOINTS.GET_MY_PROFILE),

  createProfile: (payload) =>
    sellerAxiosInstance.post(SELLER_ENDPOINTS.CREATE_PROFILE, payload),

  updateContactPhone: (payload) =>
    sellerAxiosInstance.patch(SELLER_ENDPOINTS.UPDATE_CONTACT_PHONE, payload),

  // PRODUCTS
  listMyProducts: () =>
    sellerAxiosInstance.get(SELLER_ENDPOINTS.MY_PRODUCTS),

  createProduct: (payload) =>
    sellerAxiosInstance.post(SELLER_ENDPOINTS.PRODUCTS, payload),

  updateProduct: (id, payload) =>
    sellerAxiosInstance.patch(SELLER_ENDPOINTS.PRODUCT(id), payload),

  archiveProduct: (id) =>
    sellerAxiosInstance.delete(SELLER_ENDPOINTS.PRODUCT(id)),

  deleteProductPermanent: (id) =>
    sellerAxiosInstance.delete(SELLER_ENDPOINTS.DELETE_PRODUCT_PERMANENT(id)),

  // VARIANTS
  addVariant: (productId, payload) =>
    sellerAxiosInstance.post(SELLER_ENDPOINTS.ADD_VARIANT(productId), payload),

  updateVariant: (variantId, payload) =>
    sellerAxiosInstance.patch(SELLER_ENDPOINTS.UPDATE_VARIANT(variantId), payload),

  // INVENTORY
  updateInventory: (variantId, payload) =>
    sellerAxiosInstance.patch(SELLER_ENDPOINTS.UPDATE_INVENTORY(variantId), payload),

  // IMAGES
  addImage: (productId, payload) =>
    sellerAxiosInstance.post(SELLER_ENDPOINTS.ADD_IMAGE(productId), payload),

  uploadImage: (productId, formData) =>
    sellerAxiosInstance.post(SELLER_ENDPOINTS.UPLOAD_IMAGE(productId), formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  updateImage: (imageId, payload) =>
    sellerAxiosInstance.patch(SELLER_ENDPOINTS.UPDATE_IMAGE(imageId), payload),

  deleteImage: (imageId) =>
    sellerAxiosInstance.delete(SELLER_ENDPOINTS.DELETE_IMAGE(imageId)),

  // ORDERS
  listOrders: ({ page = 1, limit = 10, status, fromDate, toDate } = {}) =>
    sellerAxiosInstance.get(SELLER_ENDPOINTS.SELLER_ORDERS, {
      params: {
        page,
        limit,
        ...(status ? { status } : {}),
        ...(fromDate ? { fromDate } : {}),
        ...(toDate ? { toDate } : {}),
      },
    }),

  getOrder: (orderId) =>
    sellerAxiosInstance.get(SELLER_ENDPOINTS.SELLER_ORDER(orderId)),

  rejectOrder: (orderId, payload) =>
    sellerAxiosInstance.post(SELLER_ENDPOINTS.REJECT_ORDER(orderId), payload),

  deleteOrder: (orderId) =>
    sellerAxiosInstance.delete(SELLER_ENDPOINTS.SELLER_ORDER(orderId)),

  updateOrderStatus: (orderId, payload) =>
    sellerAxiosInstance.patch(SELLER_ENDPOINTS.UPDATE_ORDER_STATUS(orderId), payload),

  createOrderShipment: (orderId, payload) =>
    sellerAxiosInstance.post(SELLER_ENDPOINTS.CREATE_ORDER_SHIPMENT(orderId), payload),

  getCustomerContact: (orderId) =>
    sellerAxiosInstance.get(SELLER_ENDPOINTS.ORDER_CUSTOMER_CONTACT(orderId)),

  updateCustomerVerification: (orderId, payload) =>
    sellerAxiosInstance.patch(SELLER_ENDPOINTS.UPDATE_CUSTOMER_VERIFICATION(orderId), payload),

  getResellerContact: (orderId) =>
    sellerAxiosInstance.get(SELLER_ENDPOINTS.ORDER_RESELLER_CONTACT(orderId)),

  // SHIPMENTS
  listShipments: () =>
    sellerAxiosInstance.get(SELLER_ENDPOINTS.SELLER_SHIPMENTS),

  getShipment: (shipmentId) =>
    sellerAxiosInstance.get(SELLER_ENDPOINTS.SELLER_SHIPMENT(shipmentId)),

  updateShipmentStatus: (shipmentId, payload) =>
    sellerAxiosInstance.patch(SELLER_ENDPOINTS.UPDATE_SHIPMENT_STATUS(shipmentId), payload),

  // RETURNS
  listReturns: ({ page = 1, limit = 10, status, fromDate, toDate } = {}) =>
    sellerAxiosInstance.get(SELLER_ENDPOINTS.SELLER_RETURNS, {
      params: {
        page,
        limit,
        ...(status ? { status } : {}),
        ...(fromDate ? { fromDate } : {}),
        ...(toDate ? { toDate } : {}),
      },
    }),

  approveReturn: (returnId, payload = {}) =>
    sellerAxiosInstance.patch(SELLER_ENDPOINTS.APPROVE_RETURN(returnId), payload),

  rejectReturn: (returnId, payload) =>
    sellerAxiosInstance.patch(SELLER_ENDPOINTS.REJECT_RETURN(returnId), payload),

  markReturnReceived: (returnId, payload = {}) =>
    sellerAxiosInstance.patch(SELLER_ENDPOINTS.MARK_RETURN_RECEIVED(returnId), payload),

  // CATEGORIES
  getCategories: () =>
    sellerAxiosInstance.get(SELLER_ENDPOINTS.CATEGORIES),
}

export default sellerService
