import { useEffect, useState } from 'react'
import { createOrder, createProduct, deleteProduct, dismissRestaurantOrder, estimateOrder, getCategories, getProducts, getRestaurantName, getRestaurantOrders, updateRestaurantSettings } from './restaurantApi.js'
import { findRider } from './restaurantApi.js'
import { updateProfilePhone } from './profileApi.js'
import GoogleAddressInput from './GoogleAddressInput.jsx'
import './restaurant-dashboard.css';
import riderLogo from "./assets/RIDER_LOGO_MOTTO.png";

function RestaurantDashboard({ username, onLogout }) {
  const [foods, setFoods] = useState([])
  const [categories, setCategories] = useState([])
  const [restaurantName, setRestaurantName] = useState('Restaurant')
  const [restaurantPhoneDraft, setRestaurantPhoneDraft] = useState('')
  const [restaurantPhoneError, setRestaurantPhoneError] = useState('')
  const [restaurantPhoneStatus, setRestaurantPhoneStatus] = useState('')
  const [isSavingRestaurantPhone, setIsSavingRestaurantPhone] = useState(false)
  const [restaurantAddress, setRestaurantAddress] = useState('')
  const [restaurantAddressDraft, setRestaurantAddressDraft] = useState('')
  const [restaurantCoordinates, setRestaurantCoordinates] = useState(null)
  const [restaurantAddressCoordinates, setRestaurantAddressCoordinates] = useState(null)
  const [tariffDraft, setTariffDraft] = useState('0')
  const [showRestaurantAddress, setShowRestaurantAddress] = useState(false)
  const [restaurantAddressError, setRestaurantAddressError] = useState('')
  const [restaurantAddressStatus, setRestaurantAddressStatus] = useState('')
  const [isSavingRestaurantAddress, setIsSavingRestaurantAddress] = useState(false)
  const [restaurantOrders, setRestaurantOrders] = useState([])
  const [currentOrderId, setCurrentOrderId] = useState(null)
  const [restaurantOrdersError, setRestaurantOrdersError] = useState('')
  const [restaurantOrderActionError, setRestaurantOrderActionError] = useState('')
  const [showDeliveredOrders, setShowDeliveredOrders] = useState(false)
  const [pendingDismissOrderId, setPendingDismissOrderId] = useState(null)
  const [order, setOrder] = useState([])
  const [carRequired, setCarRequired] = useState(false)
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [deliveryCoordinates, setDeliveryCoordinates] = useState(null)
  const [customerPhone, setCustomerPhone] = useState('')
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [stock, setStock] = useState('')
  const [error, setError] = useState('')
  const [orderSubmissionError, setOrderSubmissionError] = useState('')
  const [orderSubmissionStatus, setOrderSubmissionStatus] = useState('')
  const [orderEstimate, setOrderEstimate] = useState(null)
  const [orderEstimateError, setOrderEstimateError] = useState('')
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [status, setStatus] = useState('Nyitva')
  const [showStatusMenu, setShowStatusMenu] = useState(false)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [pendingDeleteProductId, setPendingDeleteProductId] = useState(null)

  useEffect(() => {
    Promise.all([
      getProducts(username),
      getRestaurantName(username),
      getCategories(username),
    ])
      .then(([products, restaurant, categoryList]) => {
        setFoods(products)
        setRestaurantName(restaurant.name)
        setRestaurantPhoneDraft(restaurant.phone_number || '')
        setRestaurantAddress(restaurant.address || '')
        setRestaurantAddressDraft(restaurant.address || '')
        const coordinates = restaurant.latitude !== null && restaurant.longitude !== null
          ? { latitude: restaurant.latitude, longitude: restaurant.longitude }
          : null
        setRestaurantCoordinates(coordinates)
        setRestaurantAddressCoordinates(coordinates)
        setTariffDraft(String(restaurant.tariff_per_km || 0))
        setCategories(categoryList)
      })
      .catch(() => setError('Az ételek nem tölthetők be.'))
      .finally(() => setIsLoading(false))
  }, [username])

  useEffect(() => {
    if (!deliveryAddress.trim() || order.length === 0) {
      return undefined
    }

    const timeoutId = window.setTimeout(async () => {
      try {
        const estimate = await estimateOrder({
          delivery_address: deliveryAddress.trim(),
          items: order.map((food) => ({ product_id: food.id, quantity: food.quantity })),
        }, username)
        setOrderEstimate(estimate)
        setOrderEstimateError('')
      } catch (requestError) {
        setOrderEstimate(null)
        setOrderEstimateError(requestError.message || 'A szállítási díj nem számolható ki.')
      }
    }, 600)

    return () => window.clearTimeout(timeoutId)
  }, [deliveryAddress, order, username])


  useEffect(() => {
    let isMounted = true

    async function refreshRestaurantOrders() {
      try {
        const orders = await getRestaurantOrders(username)
        if (isMounted) {
          setRestaurantOrders(orders)
          setRestaurantOrdersError('')
        }
      } catch {
        if (isMounted) setRestaurantOrdersError('A rendelések nem tölthetők be.')
      }
    }

    refreshRestaurantOrders()
    const intervalId = window.setInterval(refreshRestaurantOrders, 3000)
    return () => {
      isMounted = false
      window.clearInterval(intervalId)
    }
  }, [username])

  async function addFood(event) {
    event.preventDefault()
    if (!name.trim() || !price) return

    try {
      const food = await createProduct({
        name: name.trim(),
        price: Number(price),
        category_id: Number(categoryId),
        stock: Number(stock),
      }, username)
      setFoods((current) => [...current, food])
      setName('')
      setPrice('')
      setCategoryId('')
      setStock('')
    } catch {
      setError('Az étel mentése nem sikerült.')
    }
  }

  async function removeFood(foodId) {
    if (pendingDeleteProductId !== null) return
    setPendingDeleteProductId(foodId)
    setError('')
    try {
      await deleteProduct(foodId, username)
      setFoods((current) => current.filter((food) => food.id !== foodId))
      setOrder((current) => current.filter((food) => food.id !== foodId))
    } catch (requestError) {
      setError(requestError.message || 'Az étel törlése nem sikerült.')
    } finally {
      setPendingDeleteProductId(null)
    }
  }

  async function dismissDeliveredOrder(orderId) {
    if (pendingDismissOrderId !== null) return
    setPendingDismissOrderId(orderId)
    setRestaurantOrderActionError('')

    try {
      await dismissRestaurantOrder(orderId, username)
      setRestaurantOrders((current) => current.filter((item) => item.order_id !== orderId))
    } catch (requestError) {
      setRestaurantOrderActionError(requestError.message || 'A rendelés elrejtése nem sikerült.')
    } finally {
      setPendingDismissOrderId(null)
    }
  }

  async function saveRestaurantAddress(event) {
    event.preventDefault()
    if (isSavingRestaurantAddress) return

    const address = restaurantAddressDraft.trim()
    if (!address) {
      setRestaurantAddressError('Válassz ki egy pontos étteremcímet.')
      setRestaurantAddressStatus('')
      return
    }
    if (!restaurantAddressCoordinates) {
      setRestaurantAddressError('Válassz ki egy címet a Google találatai közül.')
      setRestaurantAddressStatus('')
      return
    }

    setIsSavingRestaurantAddress(true)
    setRestaurantAddressError('')
    setRestaurantAddressStatus('')
    try {
      const tariff = Number(tariffDraft)
      if (!Number.isFinite(tariff) || tariff < 0) {
        setRestaurantAddressError('Adj meg érvényes RON/km tarifát.')
        return
      }
      const savedSettings = await updateRestaurantSettings({
        address,
        latitude: restaurantAddressCoordinates.latitude,
        longitude: restaurantAddressCoordinates.longitude,
        tariff_per_km: tariff,
      }, username)
      setRestaurantAddress(savedSettings.address)
      setRestaurantAddressDraft(savedSettings.address)
      const savedCoordinates = {
        latitude: savedSettings.latitude,
        longitude: savedSettings.longitude,
      }
      setRestaurantCoordinates(savedCoordinates)
      setRestaurantAddressCoordinates(savedCoordinates)
      setTariffDraft(String(savedSettings.tariff_per_km))
      setRestaurantAddressStatus('Az étterem címe elmentve.')
    } catch (requestError) {
      setRestaurantAddressError(requestError.message || 'Az étterem címének mentése nem sikerült.')
    } finally {
      setIsSavingRestaurantAddress(false)
    }
  }

  async function saveRestaurantPhone(event) {
    event.preventDefault()
    if (isSavingRestaurantPhone) return

    setIsSavingRestaurantPhone(true)
    setRestaurantPhoneError('')
    setRestaurantPhoneStatus('')
    try {
      const savedPhone = await updateProfilePhone(restaurantPhoneDraft.trim(), username)
      setRestaurantPhoneDraft(savedPhone.phone_number)
      setRestaurantPhoneStatus('A telefonszám elmentve.')
    } catch (requestError) {
      setRestaurantPhoneError(requestError.message || 'A telefonszám mentése nem sikerült.')
    } finally {
      setIsSavingRestaurantPhone(false)
    }
  }

  function addToOrder(food) {
    setOrderSubmissionError('')
    setOrderSubmissionStatus('')
    setCurrentOrderId(null)
    setOrderEstimate(null)
    setOrderEstimateError('')
    setOrder((current) => {
      const existingFood = current.find((item) => item.id === food.id)

      if (existingFood) {
        return current.map((item) => (
          item.id === food.id ? { ...item, quantity: (item.quantity || 0) + 1 } : item
        ))
      }

      return [...current, { ...food, quantity: 1 }]
    })
  }

  function updateQuantity(foodId, change) {
    setOrderEstimate(null)
    setOrderEstimateError('')
    setOrder((current) => current
      .map((item) => item.id === foodId
        ? { ...item, quantity: (item.quantity || 1) + change }
        : item)
      .filter((item) => item.quantity > 0))
  }

  function removeFromOrder(foodId) {
    setOrderEstimate(null)
    setOrderEstimateError('')
    setOrder((current) => current.filter((item) => item.id !== foodId))
  }

  async function sendOrderToRiders() {
    if (isSubmittingOrder) return
    if (!deliveryAddress.trim()) {
      setOrderSubmissionError('A futár keresése előtt add meg a szállítási címet.')
      setOrderSubmissionStatus('')
      return
    }
    if (!deliveryCoordinates) {
      setOrderSubmissionError('Válassz ki egy címet a Google találatai közül.')
      setOrderSubmissionStatus('')
      return
    }
    if (!restaurantCoordinates) {
      setOrderSubmissionError('Előbb mentsd el az étterem pontos címét a profilmenüben.')
      setOrderSubmissionStatus('')
      return
    }
    if (!customerPhone.trim()) {
      setOrderSubmissionError('A futár keresése előtt adj meg telefonszámot.')
      setOrderSubmissionStatus('')
      return
    }
    const trimmedPhone = customerPhone.trim()
    const phoneDigitCount = trimmedPhone.replace(/\D/g, '').length
    if (!/^\+?[\d\s().-]+$/.test(trimmedPhone) || phoneDigitCount < 7 || phoneDigitCount > 15) {
      setOrderSubmissionError('Érvényes, 7–15 számjegyből álló telefonszámot adj meg.')
      setOrderSubmissionStatus('')
      return
    }

    setIsSubmittingOrder(true)
    setOrderSubmissionError('')
    setOrderSubmissionStatus('')

    try {
      const createdOrder = await createOrder({
        delivery_address: deliveryAddress.trim(),
        delivery_latitude: deliveryCoordinates.latitude,
        delivery_longitude: deliveryCoordinates.longitude,
        customer_phone: trimmedPhone,
        car_required: carRequired,
        items: order.map((food) => ({
          product_id: food.id,
          quantity: food.quantity,
        })),
      }, username)
      setCurrentOrderId(createdOrder.order_id)
      setRestaurantOrders((current) => [
        {
          order_id: createdOrder.order_id,
          status: createdOrder.status,
          delivery_address: deliveryAddress.trim(),
          distance_km: createdOrder.distance_km,
          delivery_distance_km: createdOrder.delivery_distance_km,
          delivery_fee: createdOrder.delivery_fee,
          total_amount: createdOrder.total_amount,
          rider_name: null,
        },
        ...current.filter((restaurantOrder) => restaurantOrder.order_id !== createdOrder.order_id),
      ])
      setOrder([])
      setDeliveryAddress('')
      setDeliveryCoordinates(null)
      setCustomerPhone('')
      setCarRequired(false)
      await findRider(createdOrder.order_id, username)
      setOrderSubmissionStatus(`Futár ajánlat elküldve a rendeléshez (#${createdOrder.order_id}).`)
    } catch (requestError) {
      setOrderSubmissionError(requestError.message || 'A rendelés elküldése nem sikerült.')
    } finally {
      setIsSubmittingOrder(false)
    }
  }

  const total = order.reduce((sum, food) => sum + Number(food.price) * (food.quantity || 1), 0)
  const activeOrders = restaurantOrders.filter((restaurantOrder) => restaurantOrder.status !== 'delivered')
  const deliveredOrders = restaurantOrders.filter((restaurantOrder) => restaurantOrder.status === 'delivered')

  function renderRestaurantOrder(restaurantOrder) {
    return (
      <article className="restaurant-order-card" key={restaurantOrder.order_id}>
        <div className="restaurant-order-heading">
          <strong>Rendelés #{restaurantOrder.order_id}</strong>
          <span className={`restaurant-order-status status-${restaurantOrder.status}`}>
            {restaurantOrder.status === 'waiting'
              ? 'Várakozás a futár elfogadására'
              : restaurantOrder.status === 'accepted'
                ? 'Futár elfogadta'
                : restaurantOrder.status === 'delivering'
                  ? 'Futár úton van'
                  : 'Kézbesítve'}
          </span>
          {restaurantOrder.status === 'delivered' && (
            <button
              className="restaurant-order-dismiss"
              type="button"
              aria-label={`Rendelés #${restaurantOrder.order_id} eltüntetése`}
              title="Eltüntetés az előzményekből"
              disabled={pendingDismissOrderId === restaurantOrder.order_id}
              onClick={() => dismissDeliveredOrder(restaurantOrder.order_id)}
            >
              {pendingDismissOrderId === restaurantOrder.order_id ? '…' : '×'}
            </button>
          )}
        </div>
        <small>{restaurantOrder.delivery_address}</small>
        <small>{Number(restaurantOrder.distance_km || 0).toFixed(2)} km · Szállítás: {Number(restaurantOrder.delivery_fee || 0).toFixed(2)} RON · Összesen: {Number(restaurantOrder.total_amount || 0).toFixed(2)} RON</small>
        {restaurantOrder.rider_name && (
          <small>Futár: {restaurantOrder.rider_name}</small>
        )}
      </article>
    )
  }

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <div className="brand-mark">
            <img src={riderLogo} alt="RideR Logo" className="brand-logo" />
        </div>
        <div className="topbar-meta">
          <div className="status-select">
            <button
              className="status-button"
              type="button"
              onClick={() => setShowStatusMenu((open) => !open)}
            >
              <span className={`status-dot ${status === 'Nyitva' ? 'is-online' : ''}`} />
              {status}
              <span className="status-chevron">⌄</span>
            </button>
            {showStatusMenu && (
              <div className="status-menu">
                {['Nyitva', 'Zárva', 'Ideiglenesen zárva'].map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setStatus(option)
                      setShowStatusMenu(false)
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="profile-select">
            <button
              className="avatar"
              type="button"
              onClick={() => setShowProfileMenu((open) => !open)}
            >
              RE
            </button>
            {showProfileMenu && (
              <div className="profile-menu">
                <form className="profile-phone-settings" onSubmit={saveRestaurantPhone}>
                  <label htmlFor="restaurant-phone-number">Telefonszám</label>
                  <input
                    id="restaurant-phone-number"
                    type="tel"
                    autoComplete="tel"
                    maxLength={32}
                    value={restaurantPhoneDraft}
                    required
                    onChange={(event) => {
                      setRestaurantPhoneDraft(event.target.value)
                      setRestaurantPhoneError('')
                      setRestaurantPhoneStatus('')
                    }}
                  />
                  {restaurantPhoneError && <p className="restaurant-address-message error" role="alert">{restaurantPhoneError}</p>}
                  {restaurantPhoneStatus && <p className="restaurant-address-message success" role="status">{restaurantPhoneStatus}</p>}
                  <button type="submit" disabled={isSavingRestaurantPhone}>
                    {isSavingRestaurantPhone ? 'Mentés...' : 'Telefonszám mentése'}
                  </button>
                </form>
                <button
                  type="button"
                  aria-expanded={showRestaurantAddress}
                  onClick={() => {
                    setShowRestaurantAddress((open) => !open)
                    setRestaurantAddressDraft(restaurantAddress)
                    setRestaurantAddressCoordinates(restaurantCoordinates)
                    setRestaurantAddressError('')
                    setRestaurantAddressStatus('')
                  }}
                >
                  {showRestaurantAddress ? 'Címbeállítások bezárása' : 'Beállítások'}
                </button>
                {showRestaurantAddress && (
                  <form className="restaurant-address-settings" onSubmit={saveRestaurantAddress}>
                    <label className="delivery-address-field">
                      <span>Pontos étteremcím</span>
                      <GoogleAddressInput
                        value={restaurantAddressDraft}
                        onChange={(place) => {
                          setRestaurantAddressDraft(place.address)
                          setRestaurantAddressCoordinates(
                            place.latitude !== null && place.longitude !== null
                              ? { latitude: place.latitude, longitude: place.longitude }
                              : null,
                          )
                          setRestaurantAddressError('')
                          setRestaurantAddressStatus('')
                        }}
                        placeholder="Keresd meg az étterem címét"
                      />
                    </label>
                    <label className="delivery-address-field">
                      <span>Szállítási tarifa (RON/km)</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={tariffDraft}
                        onChange={(event) => setTariffDraft(event.target.value)}
                      />
                    </label>
                    {restaurantAddressError && <p className="restaurant-address-message error" role="alert">{restaurantAddressError}</p>}
                    {restaurantAddressStatus && <p className="restaurant-address-message success" role="status">{restaurantAddressStatus}</p>}
                    <button type="submit" disabled={isSavingRestaurantAddress}>
                      {isSavingRestaurantAddress ? 'Mentés...' : 'Cím mentése'}
                    </button>
                  </form>
                )}
                <button type="button" onClick={onLogout}>Log out</button>
              </div>
            )}
          </div>
        </div>
      </header>

      <section className="dashboard-content">
        <aside className="sidebar">
          <p className="eyebrow">Étlap kezelése</p>

          <form className="restaurant-form" onSubmit={addFood} style={{ display: 'grid', gap: 8, marginBottom: 19 }}>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Étel neve" />
            <input value={price} onChange={(event) => setPrice(event.target.value)} type="number" min="0" step="0.01" placeholder="Ár (RON)" />
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} required>
              <option value="">Kategória kiválasztása</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            <input value={stock} onChange={(event) => setStock(event.target.value)} type="number" min="0" step="1" placeholder="Készlet" required />
            <button className="duty-toggle active" type="submit">+ Étel hozzáadása</button>
          </form>
          {error && <p className="login-message" role="status">{error}</p>}

          <div className="orders-heading"><h2>Étlap</h2><span>{foods.length}</span></div>
          <div className="restaurant-menu-list">
            {isLoading ? <p>Étlap betöltése...</p> : foods.map((food) => (
              <div className="restaurant-menu-card" key={food.id}>
                <span className="restaurant-menu-icon">🍽</span>
                <span className="restaurant-menu-copy"><strong>{food.name}</strong><small>{Number(food.price).toFixed(2)} RON</small></span>
                <button className="restaurant-menu-add" type="button" onClick={() => addToOrder(food)}>+</button>
                <button
                  className="restaurant-menu-remove"
                  type="button"
                  onClick={() => removeFood(food.id)}
                  disabled={pendingDeleteProductId === food.id}
                  aria-label={`${food.name} törlése`}
                  title="Étel törlése"
                >
                  {pendingDeleteProductId === food.id ? '…' : '×'}
                </button>
              </div>
            ))}
          </div>
        </aside>

        <section className="map-panel" style={{ padding: '54px 5vw', background: 'var(--paper)' }}>
          <p className="eyebrow">Aktuális rendelés</p>
          <div className="order-heading-row">
            <h2 style={{ fontSize: 28, marginBottom: 24 }}>
              {order.length > 0
                ? 'Új rendelés'
                : currentOrderId !== null
                  ? `Rendelés #${currentOrderId}`
                  : '---'}
            </h2>
            {order.length > 0 && (
              <label className={`car-required-toggle ${carRequired ? 'is-checked' : ''}`}>
                <input
                  type="checkbox"
                  checked={carRequired}
                  onChange={(event) => setCarRequired(event.target.checked)}
                />
                <span>Autó szükséges</span>
              </label>
            )}
          </div>
          <label className="delivery-address-field">
            <span>Szállítási cím</span>
            <GoogleAddressInput
              value={deliveryAddress}
              onChange={(place) => {
                setDeliveryAddress(place.address)
                setDeliveryCoordinates(
                  place.latitude !== null && place.longitude !== null
                    ? { latitude: place.latitude, longitude: place.longitude }
                    : null,
                )
              }}
              placeholder="Add meg a szállítási címet"
            />
          </label>
          {order.length === 0 ? <p style={{ color: 'var(--muted)' }}>Válassz ételt az étlapról.</p> : (
            <div className="order-list">
              <label className="delivery-address-field">
                <span>Telefonszám</span>
                <input
                  type="tel"
                  autoComplete="tel"
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  placeholder="Adj meg egy telefonszámot"
                  required
                />
              </label>
              {order.map((food) => (
                <div className="order-card" key={food.id}>
                  <span className="order-copy"><strong>{food.name}</strong><small>{Number(food.price).toFixed(2)} RON</small></span>
                  <span className="quantity-control">
                    <button className="quantity-button" type="button" onClick={() => updateQuantity(food.id, -1)} aria-label={`${food.name} mennyiségének csökkentése`}>−</button>
                    <span className="quantity-value">{food.quantity}</span>
                    <button className="quantity-button" type="button" onClick={() => updateQuantity(food.id, 1)} aria-label={`${food.name} mennyiségének növelése`}>+</button>
                    <button
                      className="order-item-remove"
                      type="button"
                      onClick={() => removeFromOrder(food.id)}
                      aria-label={`${food.name} eltávolítása a rendelésből`}
                      title="Eltávolítás a rendelésből"
                    >
                      ×
                    </button>
                  </span>
                </div>
              ))}
              {orderEstimate && (
                <div className="order-estimate">
                  <span>Távolság: {orderEstimate.distance_km.toFixed(2)} km</span>
                  <span>Szállítás: {orderEstimate.delivery_fee.toFixed(2)} RON</span>
                  <strong>Fizetendő: {orderEstimate.total_amount.toFixed(2)} RON</strong>
                </div>
              )}
              {orderEstimateError && <p className="order-estimate-error" role="status">{orderEstimateError}</p>}
              <div className="orders-heading" style={{ marginTop: 12 }}><h2>Összesen</h2><strong>{total.toFixed(2)} RON</strong></div>
            </div>
          )}
        </section>
      </section>
      <section className="restaurant-orders-panel" aria-live="polite">
        {restaurantOrderActionError && (
          <p className="login-message" role="alert">{restaurantOrderActionError}</p>
        )}
        {restaurantOrdersError
          ? <p className="login-message" role="alert">{restaurantOrdersError}</p>
          : (
            <>
              <section className="restaurant-active-orders" aria-labelledby="active-orders-heading">
                <div className="orders-heading">
                  <h2 id="active-orders-heading">Aktív rendelések</h2>
                  <span>{activeOrders.length}</span>
                </div>
                {activeOrders.length === 0
                  ? <p className="restaurant-orders-empty">Jelenleg nincs aktív rendelés.</p>
                  : (
                    <div className="restaurant-orders-list">
                      {activeOrders.map(renderRestaurantOrder)}
                    </div>
                  )}
              </section>

              <section
                className="restaurant-order-history"
                aria-labelledby="restaurant-order-history-heading"
              >
                <div className="restaurant-order-history-header">
                  <div className="restaurant-order-history-heading">
                    <h3 id="restaurant-order-history-heading">Rendelési előzmények</h3>
                    <span>{deliveredOrders.length}</span>
                  </div>
                  <button
                    className="restaurant-order-history-toggle"
                    type="button"
                    aria-expanded={showDeliveredOrders}
                    aria-controls="restaurant-order-history-list"
                    onClick={() => setShowDeliveredOrders((showing) => !showing)}
                  >
                    {showDeliveredOrders ? 'Előzmények elrejtése' : 'Előzmények megtekintése'}
                  </button>
                </div>
                <div
                  className="restaurant-order-history-content"
                  id="restaurant-order-history-list"
                  hidden={!showDeliveredOrders}
                >
                  {deliveredOrders.length === 0
                    ? <p className="restaurant-orders-empty">Még nincs kézbesített rendelés.</p>
                    : (
                      <div className="restaurant-order-history-list">
                        {deliveredOrders.map(renderRestaurantOrder)}
                      </div>
                    )}
                </div>
              </section>
            </>
          )}
      </section>
      {order.length > 0 && (
        <>
          {orderSubmissionError && <p className="order-submission-message error" role="alert">{orderSubmissionError}</p>}
          <button
            className="find-rider-button"
            type="button"
            onClick={sendOrderToRiders}
            disabled={isSubmittingOrder}
          >
            {isSubmittingOrder ? 'Küldés...' : 'Find Rider'}
          </button>
        </>
      )}
      {order.length === 0 && orderSubmissionStatus && (
        <p className="order-submission-message success" role="status">{orderSubmissionStatus}</p>
      )}
    </main>
  )
}

export default RestaurantDashboard