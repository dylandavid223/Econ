import { useAsyncData } from '../hooks/useAsyncData'
import { fetchDevices } from '../api/catalog'
import { ErrorState, LoadingState } from '../components/AsyncState'
import type { Device } from '../api/types'

export default function Marketplace() {
  const { data, error, loading, reload } = useAsyncData<Device[]>(
    fetchDevices,
    []
  )
  const devices = data ?? []

  return (
    <>
      <section className="page-header">
        <div className="container">
          <span className="hero-eyebrow">IoT Performance Devices</span>
          <h1 className="page-title">Gear that powers your profile.</h1>
          <p className="page-subtitle">
            Every StadiEcon device pairs once to your private athlete profile —
            then streams your training and race data automatically. No cables,
            no spreadsheets, no guesswork.
          </p>
        </div>
      </section>

      <section className="section section-cream">
        <div className="container">
          {loading ? (
            <LoadingState label="Loading devices..." />
          ) : error ? (
            <ErrorState error={error} onRetry={reload} />
          ) : (
            <div className="devices-grid">
              {devices.map((device) => (
                <article key={device.id} className="device-card">
                  <div className="device-visual">
                    <img
                      src={device.image}
                      alt={device.name}
                      loading="lazy"
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block',
                      }}
                    />
                  </div>
                  <div className="device-body">
                    <span className="device-badge">{device.category}</span>
                    <h3 className="device-name">{device.name}</h3>
                    <p className="device-desc">{device.description}</p>

                    <ul className="device-specs">
                      {device.specs.map((spec) => (
                        <li key={spec}>{spec}</li>
                      ))}
                    </ul>

                    <div className="device-tracks">
                      <h4>What it tracks</h4>
                      <ul className="device-metrics">
                        {device.tracks.map((metric) => (
                          <li key={metric}>
                            <span className="metric-dot" aria-hidden="true">
                              •
                            </span>
                            {metric}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="device-footer">
                      <span className="device-price">{device.price}</span>
                      <button type="button" className="btn-primary device-cta">
                        Buy
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section section-paper">
        <div className="container">
          <div className="cta-band-inner">
            <h2>One profile. Every device.</h2>
            <p>
              Pair any StadiEcon device once and it will follow you across your
              private dashboard, coach reports, and sponsor conversations —
              without you lifting a finger.
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
