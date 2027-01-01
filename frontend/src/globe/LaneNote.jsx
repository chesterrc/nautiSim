import './LaneNote.css';

/** What the dotted lines are, where they come from and what they are not for. */
export default function LaneNote() {
  return (
    <div className="lane-note">
      <p>
        Dotted lines: approximate corridors derived from 2015-2021 commercial-vessel AIS position
        density. Connected places are chosen by hand. Illustrative only, not for navigation.
      </p>
      <p>
        The World Bank:{' '}
        <a href="https://datacatalog.worldbank.org/search/dataset/0037580/global-shipping-traffic-density">
          Global Shipping Traffic Density
        </a>
        : IMF World Seaborne Trade Monitoring System (Cerdeiro, Komaromi, Liu and Saeed, 2020).
        Modified from the original;{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
      </p>
    </div>
  );
}
