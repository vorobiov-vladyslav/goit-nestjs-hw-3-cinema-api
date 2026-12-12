import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  configureApp(app);

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Cinema API')
    .setDescription(
      'REST API кінотеатру: фільми, зали, сеанси та бронювання. ' +
        'ДЗ №3 курсу «Back-end розробка з Node.js (NestJS)». ' +
        'MongoDB, Mongoose, вкладені місця й бронювання та атомарне оновлення документа сеансу.',
    )
    .setVersion('3.0')
    .addTag('films', 'Фільми')
    .addTag('halls', 'Зали та їхні місця')
    .addTag('showings', 'Сеанси та схема місць')
    .addTag('bookings', 'Бронювання')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document);

  const port = app.get(ConfigService).getOrThrow<number>('PORT');
  await app.listen(port);

  console.log(`Cinema API is running on http://localhost:${port}`);
  console.log(`Swagger docs: http://localhost:${port}/docs`);
}

void bootstrap();
