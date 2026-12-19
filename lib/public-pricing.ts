import {editgooUrl} from './seo';

export const publicPricing={
  currency:'USD',checkoutAvailable:false,url:editgooUrl+'/pricing',
  plans:[
    {name:'Free',monthly:0,threeMonths:null},
    {name:'Starter',monthly:3.99,threeMonths:9.99},
    {name:'Pro All-in-One',monthly:9.99,threeMonths:24.99},
  ],
};
