import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ProductCategoriesComponent } from './pages/product-categories.component';
import { ProductListComponent } from './pages/product-list.component';
import { StockMovesPageComponent } from './pages/stock-moves-page/stock-moves-page.component';

const routes: Routes = [
  { path: '', redirectTo: 'list', pathMatch: 'full' },
  { path: 'categories', component: ProductCategoriesComponent },
  { path: 'list', component: ProductListComponent },
  { path: 'stock-moves', component: StockMovesPageComponent },
  { path: 'stock-moves/:productId', component: StockMovesPageComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ProductsRoutingModule {}
