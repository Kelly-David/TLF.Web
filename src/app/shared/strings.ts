export class Strings {

    // Collections
    static horsesCollection           = 'horses' as string;
    static routesCollection           = 'routes' as string;
    static V1horseCollection          = 'horse' as string;
    static V1routeCollection          = 'horseroute' as string;
    static V1fileCollection           = 'file' as string;
    static V1progenyCollection        = 'progeny' as string;
    static V1accoladeCollection       = 'accolade' as string;
    static V1groupCollection          = 'family' as string;
    static V1salesCollection          = 'salehorses' as string;
    static V1ConfigurationCollection  = 'configuration' as string;

    // View Content
    static metaDataName         = 'Description' as string;
    static metaDataContent      = 'Turra Lodge Farm is a family-owned American Miniature Horse breeding farm in Carlow, Ireland. Explore our horses, breeding programme, show results and horses for sale.' as string;
    
    static titleIndex                = "TLF | American Miniature Horses" as string;
    static titleOurFarm              = "Our Farm" as string;
    static titlePygmyGoats           = "Pygmy Goats" as string;
    static titleTheMiniatureHorse    = "The Miniature Horse" as string;
    static titleOurProgram           = "Our Program" as string;
    static titleExpectedFoals        = "Expected Foals" as string;
    static titleShowing              = "Showing" as string;
    static titleShowResults          = "Show Results" as string;
    static titlePastChampions        = "Past Champions" as string;
    static titleCurrentOpportunities = "Sales" as string;
    static titleRecentSales          = "Recent Sales" as string;
    static titleContact              = "Contact" as string;
    static titleLinks                = "Links" as string;
    static titleLogout               = "Logout" as string;

    /** Browser tab title, in the same form the prerendered pages use. */
    static pageTitle(name: string): string {
        return `${name} | Turra Lodge Farm`;
    }

    static routeIndex                = "home" as string;
    static routeOurFarm              = "our-farm" as string;
    static routePygmyGoats           = "pygmy-goats" as string;
    static routeTheMiniatureHorse    = "breeding/the-miniature-horse" as string;
    static routeOurProgram           = "breeding/our-program" as string;
    static routeExpectedFoals        = "breeding/expected-foals" as string;
    static routeShowing              = "showing" as string;
    static routeShowResults          = "show-results" as string;
    static routePastChampions        = "past-champions" as string;
    static routeCurrentOpportunities = "sales" as string;
    static routeRecentSales          = "recent-sales" as string;
    static routeContact              = "contact" as string;
    static routeLinks                = "links" as string;
    static routeLogout               = "logout" as string;

    // Sales
    static salesEmail                = "info@turralodgefarm.com" as string;
    static salesPhone                = "+353862497348" as string;
    static salesPhoneDisplay         = "+353 (0)86 249 7348" as string;
    static salesPriceOnRequest       = "Price on request" as string;
    // price tiers shown as € to €€€€ on the Sales page key; edit labels here
    static salesPriceTiers: Array<{ tier: number; label: string }> = [
        { tier: 1, label: 'Under €2,000' },
        { tier: 2, label: '€2,000 – €3,500' },
        { tier: 3, label: '€3,500 – €5,000' },
        { tier: 4, label: 'Over €5,000' }
    ];

}