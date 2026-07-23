import chevronIcon from '../../assets/figma/filters/chevron.svg'
import searchIcon from '../../assets/figma/filters/search.svg'
import dispatcherIcon from '../../assets/figma/overview/dispatcher.svg'
import powerIcon from '../../assets/figma/overview/power.svg'
import signalsIcon from '../../assets/figma/overview/signals.svg'
import stationsIcon from '../../assets/figma/overview/stations.svg'
import trendIcon from '../../assets/figma/overview/trend.svg'
import workIcon from '../../assets/figma/overview/work.svg'

export const figmaAssets = {
  overview: {
    dispatcher: dispatcherIcon,
    stations: stationsIcon,
    trend: trendIcon,
    power: powerIcon,
    work: workIcon,
    signals: signalsIcon,
  },
  filters: {
    chevron: chevronIcon,
    search: searchIcon,
  },
} as const
