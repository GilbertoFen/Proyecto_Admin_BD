FROM jupyter/all-spark-notebook:spark-3.5.0

USER root

RUN pip install --no-cache-dir \
    psycopg2-binary \
    sqlalchemy \
    pandas \
    boto3

ENV ICEBERG_VERSION=1.10.0
RUN wget -q \
    "https://repo1.maven.org/maven2/org/apache/iceberg/iceberg-spark-runtime-3.5_2.12/${ICEBERG_VERSION}/iceberg-spark-runtime-3.5_2.12-${ICEBERG_VERSION}.jar" \
    -O /usr/local/spark/jars/iceberg-spark-runtime-3.5_2.12.jar

RUN wget -q \
    "https://jdbc.postgresql.org/download/postgresql-42.7.7.jar" \
    -O /usr/local/spark/jars/postgresql-42.7.7.jar

RUN wget -q \
    "https://repo1.maven.org/maven2/org/apache/hadoop/hadoop-aws/3.3.4/hadoop-aws-3.3.4.jar" \
    -O /usr/local/spark/jars/hadoop-aws-3.3.4.jar && \
    wget -q \
    "https://repo1.maven.org/maven2/com/amazonaws/aws-java-sdk-bundle/1.12.262/aws-java-sdk-bundle-1.12.262.jar" \
    -O /usr/local/spark/jars/aws-java-sdk-bundle-1.12.262.jar

USER ${NB_UID}