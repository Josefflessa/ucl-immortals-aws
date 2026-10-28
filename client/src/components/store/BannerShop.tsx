import { useEffect, useState } from 'react';
import { Tab, TabList, TabPanel, Tabs } from '../../design-system';
import { HALLOWEEN_BANNER_END_AT } from '@shared/game/album';
import DailyBannerShop from './DailyBannerShop';
import Banner2Shop from './Banner2Shop';
import HalloweenBannerShop from './HalloweenBannerShop';

export default function BannerShop() {
  const [now, setNow] = useState(() => Date.now());
  const [activeTab, setActiveTab] = useState('daily');
  const showBanner3 = now < HALLOWEEN_BANNER_END_AT;
  const selectedTab = !showBanner3 && activeTab === 'halloween' ? 'daily' : activeTab;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <Tabs value={selectedTab} onValueChange={setActiveTab}>
      <TabList aria-label="Tipo de banner" className="ui-tabs--equal">
        <Tab value="daily">Banner 1</Tab>
        <Tab value="banner-2">Banner 2</Tab>
        {showBanner3 ? <Tab value="halloween">Banner 3</Tab> : null}
      </TabList>
      <TabPanel value="daily" className="pt-4"><DailyBannerShop /></TabPanel>
      <TabPanel value="banner-2" className="pt-4"><Banner2Shop /></TabPanel>
      {showBanner3 ? <TabPanel value="halloween" className="pt-4"><HalloweenBannerShop /></TabPanel> : null}
    </Tabs>
  );
}
