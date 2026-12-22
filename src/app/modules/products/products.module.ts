import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { ProductCategoriesComponent } from './pages/product-categories.component';
import { ProductListComponent } from './pages/product-list.component';
import { StockMovesPageComponent } from './pages/stock-moves-page/stock-moves-page.component';
import { StockMovesService } from './pages/stock-moves-page/stock-moves-page.service';
import { ProductsRoutingModule } from './products-routing.module';

@NgModule({
  declarations: [ProductCategoriesComponent, ProductListComponent, StockMovesPageComponent],
  imports: [CommonModule, SharedModule, ProductsRoutingModule],
  providers: [StockMovesService],
})
export class ProductsModule {}
